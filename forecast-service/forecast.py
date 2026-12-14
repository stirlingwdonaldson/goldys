from __future__ import annotations

import logging

import numpy as np
import pandas as pd

from external import Config, build_external_features
from features import (
    TARGET_NET,
    TARGET_SHARE,
    add_calendar_features,
    add_lag_features,
    prepare_matrix,
)
from model import TrainedModels, score

LOGGER = logging.getLogger(__name__)


MATURING_COLUMNS = ["booked_covers"]


def _exponential_maturity(lead: np.ndarray, floor: float, tau: float) -> np.ndarray:

    return floor + (1.0 - floor) * np.exp(-lead / tau)


def estimate_pickup_curve(
    daily: pd.DataFrame,
    snapshot_date: pd.Timestamp,
    *,
    max_lead: int = 60,
    column: str = "booked_covers",
) -> pd.Series:


    flat = pd.Series(1.0, index=range(max_lead + 1))
    history = daily[daily["date"] < snapshot_date]
    future = daily[daily["date"] >= snapshot_date].copy()

    if history.empty or future.empty:
        LOGGER.warning(
            "Cannot estimate a pickup curve without both settled history and "
            "future bookings — assuming the book is always complete, which "
            "will bias longer-horizon forecasts low."
        )
        return flat

    settled_by_dow = history.groupby(history["date"].dt.dayofweek)[column].mean()
    future["lead"] = (future["date"] - snapshot_date).dt.days
    future["expected_final"] = future["date"].dt.dayofweek.map(settled_by_dow)
    future = future[
        (future["expected_final"] > 0) & future["lead"].between(0, max_lead)
    ]
    if len(future) < 5:
        LOGGER.warning(
            "Only %d future dates with bookings — too few to estimate a pickup "
            "curve. Falling back to the same-weekday average for future days.",
            len(future),
        )
        return flat

    ratio = (future[column] / future["expected_final"]).clip(0, 1.2).to_numpy()
    lead = future["lead"].to_numpy(dtype="float64")

    try:
        from scipy.optimize import curve_fit

        params, _ = curve_fit(
            _exponential_maturity,
            lead,
            ratio,
            p0=[0.05, 7.0],
            bounds=([0.0, 0.5], [0.6, 60.0]),
            maxfev=20000,
        )
        floor, tau = float(params[0]), float(params[1])
    except Exception as exc:
        LOGGER.warning(
            "Pickup-curve fit failed (%s) — falling back to a fixed 7-day "
            "half-life, which is the shape usually seen in casual dining.",
            exc,
        )
        floor, tau = 0.15, 7.0

    index = np.arange(max_lead + 1)
    curve = pd.Series(
        _exponential_maturity(index.astype("float64"), floor, tau), index=index
    )
    return curve.clip(lower=0.02, upper=1.0)


def weekday_curve_frame(pickup_curve: list[list[float] | None] | None) -> pd.DataFrame | None:
    if not pickup_curve:
        return None
    width = max((len(row) for row in pickup_curve if row), default=0)
    if width == 0:
        return None
    columns = {}
    for dow, row in enumerate(pickup_curve[:7]):
        values = np.full(width, np.nan)
        if row:
            values[: len(row)] = [np.nan if v is None else float(v) for v in row]
        columns[dow] = values
    return pd.DataFrame(columns).clip(lower=0.02, upper=1.0)


def apply_maturity(
    daily: pd.DataFrame,
    snapshot_date: pd.Timestamp | None,
    curve: pd.Series | None = None,
    *,
    columns: list[str] | None = None,
    weekday_curve: pd.DataFrame | None = None,
) -> pd.DataFrame:


    if snapshot_date is None or daily.empty:
        return daily

    columns = columns or [c for c in MATURING_COLUMNS if c in daily.columns]
    if curve is None:
        curve = estimate_pickup_curve(daily, snapshot_date)

    out = daily.copy()
    future_mask = out["date"] >= snapshot_date
    if not future_mask.any():
        return out

    history = out[~future_mask]
    lead = (out.loc[future_mask, "date"] - snapshot_date).dt.days
    maturity = lead.clip(0, curve.index.max()).map(curve).astype("float64")
    dow = out.loc[future_mask, "date"].dt.dayofweek
    if weekday_curve is not None:
        capped = lead.clip(0, len(weekday_curve) - 1).to_numpy()
        learned = np.array(
            [weekday_curve.at[l, d] for l, d in zip(capped, dow.to_numpy())], dtype="float64"
        )
        maturity = maturity.where(np.isnan(learned), pd.Series(learned, index=maturity.index))

    for column in columns:


        out[column] = out[column].astype("float64")
        settled_by_dow = history.groupby(history["date"].dt.dayofweek)[column].mean()
        fallback = dow.map(settled_by_dow).astype("float64")
        observed = out.loc[future_mask, column].astype("float64")
        expected_remaining = (1.0 - maturity) * fallback
        out.loc[future_mask, column] = (observed + expected_remaining).fillna(fallback)

    out["book_maturity"] = np.nan
    out.loc[future_mask, "book_maturity"] = maturity.to_numpy()
    out["book_maturity"] = out["book_maturity"].fillna(1.0)
    return out


def simulate_book_maturity(
    daily: pd.DataFrame, cutoff: pd.Timestamp, curve: pd.Series
) -> pd.DataFrame:


    if daily.empty:
        return daily

    out = daily.copy()
    future_mask = out["date"] > cutoff
    if not future_mask.any():
        return out

    lead = (out.loc[future_mask, "date"] - cutoff).dt.days
    maturity = lead.clip(0, curve.index.max()).map(curve).astype("float64")

    for column in MATURING_COLUMNS:
        if column in out.columns:
            out[column] = out[column].astype("float64")
            out.loc[future_mask, column] = out.loc[future_mask, column] * maturity

    return apply_maturity(out, cutoff + pd.Timedelta(days=1), curve=curve)


def _estimate_future_bookings(frame: pd.DataFrame, cutoff: pd.Timestamp) -> pd.Series:


    history = frame[(frame["date"] <= cutoff) & frame["booked_covers"].notna()]
    if history.empty:
        return frame["booked_covers"]

    recent = history[history["date"] > cutoff - pd.Timedelta(days=56)]
    recent = recent if not recent.empty else history
    by_dow = recent.groupby(recent["date"].dt.dayofweek)["booked_covers"].mean()

    filled = frame["booked_covers"].copy()
    missing = filled.isna() & (frame["date"] > cutoff)
    filled.loc[missing] = frame.loc[missing, "date"].dt.dayofweek.map(by_dow)
    return filled


def build_future_frame(
    internal: pd.DataFrame,
    config: Config,
    *,
    horizon: int | None = None,
    force_refresh: bool = False,
    simulate_maturity: bool = False,
    pickup_curve: list[list[float] | None] | None = None,
) -> tuple[pd.DataFrame, pd.Timestamp, tuple[str, ...]]:


    horizon = int(horizon or config.get("forecast.horizon_days", 14))


    labelled = internal.loc[internal[TARGET_NET].notna(), "date"]
    if labelled.empty:
        raise ValueError("Internal data has no actual revenue — nothing to model")
    cutoff = labelled.max()

    history_start = pd.Timestamp(config.get("data.history_start", "2025-01-01"))
    start = min(history_start, internal["date"].min())


    end = cutoff + pd.Timedelta(days=horizon)

    spine = pd.DataFrame({"date": pd.date_range(start, end, freq="D")})
    frame = spine.merge(internal, on="date", how="left")

    external = build_external_features(config, start, end, force_refresh=force_refresh)
    frame = frame.merge(external.frame, on="date", how="left")

    frame = add_calendar_features(frame)


    frame["observed_booked_covers"] = frame["booked_covers"]


    today = pd.Timestamp.now(
        tz=config.get("venue.timezone", "Australia/Melbourne")
    ).normalize().tz_localize(None)
    snapshot = max(today, cutoff + pd.Timedelta(days=1))
    curve = estimate_pickup_curve(frame, snapshot)
    if simulate_maturity:
        frame = simulate_book_maturity(frame, cutoff, curve)
    else:
        frame = apply_maturity(
            frame, snapshot, curve=curve, weekday_curve=weekday_curve_frame(pickup_curve)
        )


    frame["booked_covers"] = _estimate_future_bookings(frame, cutoff)
    frame = frame[frame["date"] >= internal["date"].min()].reset_index(drop=True)
    return frame, cutoff, external.warnings


def forecast(
    internal: pd.DataFrame,
    models: TrainedModels,
    config: Config,
    *,
    horizon: int | None = None,
    force_refresh: bool = False,
    feature_sink: list[dict] | None = None,
    simulate_maturity: bool = False,
) -> pd.DataFrame:


    frame, cutoff, _warnings = build_future_frame(
        internal,
        config,
        horizon=horizon,
        force_refresh=force_refresh,
        simulate_maturity=simulate_maturity,
    )

    future_dates = frame.loc[frame["date"] > cutoff, "date"].sort_values()
    if future_dates.empty:
        LOGGER.warning("No future dates to forecast")
        return pd.DataFrame()

    working = frame.copy()
    predictions: list[dict] = []

    for target_date in future_dates:
        featured = add_lag_features(working, config)
        row = featured[featured["date"] == target_date]

        net = float(
            np.expm1(models.net_model.predict(prepare_matrix(row, models.features))[0])
        )
        net = max(net, 0.0)

        share = float(
            models.share_model.predict(prepare_matrix(row, models.share_features))[0]
        )
        share = float(np.clip(share, 0.05, 0.95))


        mask = working["date"] == target_date
        working.loc[mask, TARGET_NET] = net
        working.loc[mask, TARGET_SHARE] = share
        working.loc[mask, "food_revenue"] = net * share
        working.loc[mask, "bev_revenue"] = net * (1 - share)

        if feature_sink is not None:
            vector = prepare_matrix(row, models.features).iloc[0]
            feature_sink.append(
                {
                    "date": target_date.strftime("%Y-%m-%d"),
                    "features": {
                        name: (None if pd.isna(value) else float(value))
                        for name, value in vector.items()
                    },
                }
            )

        baseline = row["net_revenue_dow_mean_4"].to_numpy(dtype=float)
        predictions.append(
            {
                "date": target_date,
                "day": target_date.day_name(),
                "forecast_net_revenue": net,
                "forecast_food_revenue": net * share,
                "forecast_bev_revenue": net * (1 - share),
                "forecast_food_share": share,
                "baseline_net_revenue": (
                    float(baseline[0]) if baseline.size and not np.isnan(baseline[0])
                    else np.nan
                ),
                "bookings_used": row["booked_covers"].to_numpy(dtype=float)[0]
                if row["booked_covers"].notna().any()
                else np.nan,
                "public_holiday": row["public_holiday"].to_numpy()[0],
                "public_holiday_name": row["public_holiday_name"].to_numpy()[0],
                "school_holiday": row["school_holiday"].to_numpy()[0],
                "uni_in_session": row["uni_in_session"].to_numpy()[0],
                "service_temp_max_c": row["service_temp_max_c"].to_numpy()[0],
                "service_rain_mm": row["service_rain_mm"].to_numpy()[0],
                "weather_source": row["weather_source"].to_numpy()[0],
            }
        )

    return pd.DataFrame(predictions)


def backtest(frame: pd.DataFrame, models: TrainedModels) -> pd.DataFrame:

    return models.validation_rows.copy()


def backtest_summary(backtest: pd.DataFrame) -> dict:

    if backtest.empty:
        return {}

    actual = backtest["actual_net_revenue"].astype(float)
    predicted = backtest["predicted_net_revenue"].astype(float)
    baseline = backtest["baseline_net_revenue"].astype(float)

    def _score(values: pd.Series) -> dict[str, float]:
        return score(actual, values).as_dict()

    by_day = (
        backtest.assign(abs_error=(predicted - actual).abs())
        .groupby("day", dropna=False)
        .agg(
            n=("actual_net_revenue", "size"),
            mae=("abs_error", "mean"),
            mape=("abs_pct_error", "mean"),
            mean_actual=("actual_net_revenue", "mean"),
            mean_predicted=("predicted_net_revenue", "mean"),
        )
        .reset_index()
    )

    order = [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
    ]
    by_day["sort"] = by_day["day"].map({name: i for i, name in enumerate(order)})
    by_day = by_day.sort_values("sort").drop(columns="sort")

    residuals = (predicted - actual).dropna()
    return {
        "fitted": _score(predicted),
        "baseline": _score(baseline),
        "by_weekday": by_day,
        "residual_mean": float(residuals.mean()) if len(residuals) else None,
        "residual_std": float(residuals.std()) if len(residuals) else None,
        "worst_days": backtest.reindex(
            backtest["abs_pct_error"].sort_values(ascending=False).index
        ).head(10),
    }
