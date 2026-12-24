from __future__ import annotations

import numpy as np
import pandas as pd

from external import WEATHER_COLUMNS, Config, build_external_features

TARGET_NET = "net_revenue"
TARGET_SHARE = "food_share"

PUBLIC_HOLIDAY_FEATURE_COLUMNS = [
    "public_holiday",
    "public_holiday_eve",
    "day_after_public_holiday",
]

WEATHER_FEATURE_COLUMNS = [c for c in WEATHER_COLUMNS if c != "weather_source"]

MIN_SHARE_DAYS = 28
MIN_SHARE_COVERAGE = 0.8

_FALLBACK_FLOOR, _FALLBACK_DAYS = 0.15, 7.0
_HOLIDAY_SUNDAY_WEIGHT = 0.8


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


def _usual_covers(history: pd.DataFrame, dates: pd.Series) -> pd.Series:
    usual = history.groupby(history["date"].dt.day_of_week)["booked_covers"].mean()
    return dates.dt.day_of_week.map(usual).astype("float64")


def top_up_bookings(
    daily: pd.DataFrame, today: pd.Timestamp, weekday_curve: pd.DataFrame | None = None
) -> pd.DataFrame:
    out = daily.copy()
    out["booked_covers"] = out["booked_covers"].astype("float64")
    future = out["date"] >= today
    if not future.any():
        return out
    lead = (out.loc[future, "date"] - today).dt.days.to_numpy() + 1
    dow = out.loc[future, "date"].dt.day_of_week.to_numpy()
    share = _FALLBACK_FLOOR + (1 - _FALLBACK_FLOOR) * np.exp(-lead / _FALLBACK_DAYS)
    if weekday_curve is not None:
        capped = np.minimum(lead, len(weekday_curve) - 1)
        learned = np.array([weekday_curve.at[n, d] for n, d in zip(capped, dow)])
        share = np.where(np.isnan(learned), share, learned)
    usual = _usual_covers(out[~future], out.loc[future, "date"])
    observed = out.loc[future, "booked_covers"]
    out.loc[future, "booked_covers"] = (observed + (1.0 - share) * usual).fillna(usual)
    return out


def build_future_frame(
    internal: pd.DataFrame,
    config: Config,
    *,
    horizon: int,
    pickup_curve: list[list[float] | None] | None = None,
) -> tuple[pd.DataFrame, pd.Timestamp, tuple[str, ...]]:
    labelled = internal.loc[internal[TARGET_NET].notna(), "date"]
    if labelled.empty:
        raise ValueError("Internal data has no actual revenue — nothing to model")
    cutoff = labelled.max()
    start, end = internal["date"].min(), cutoff + pd.Timedelta(days=horizon)
    frame = pd.DataFrame({"date": pd.date_range(start, end, freq="D")}).merge(
        internal, on="date", how="left"
    )
    external = build_external_features(config, start, end)
    frame = frame.merge(external.frame, on="date", how="left")
    frame["observed_booked_covers"] = frame["booked_covers"]
    today = (
        pd.Timestamp.now(tz=config.require("venue.timezone")).normalize().tz_localize(None)
    )
    frame = top_up_bookings(
        frame, max(today, cutoff + pd.Timedelta(days=1)), weekday_curve_frame(pickup_curve)
    )
    unbooked = frame["booked_covers"].isna() & (frame["date"] > cutoff)
    frame.loc[unbooked, "booked_covers"] = _usual_covers(
        frame[frame["date"] <= cutoff], frame.loc[unbooked, "date"]
    )
    return frame, cutoff, external.warnings


def weekday_baseline(history: pd.Series, dates: pd.Series) -> list[float | None]:
    recent = history.groupby(history.index.day_of_week).apply(lambda s: s.iloc[-4:].mean())
    return [recent.get(day.day_of_week) for day in dates]


def apply_holidays(
    history: pd.Series,
    names: pd.Series,
    dates: list[pd.Timestamp],
    quantiles: list[list[float]],
) -> tuple[list[str], list[str]]:
    applied: list[str] = []
    unknown: list[str] = []

    def recent(dow: int) -> pd.Series:
        return history[history.index.day_of_week == dow].iloc[-4:]

    for i, day in enumerate(dates):
        name = names.get(day, "")
        median = quantiles[0][i]
        if not name or not np.isfinite(median) or median <= 0:
            continue
        same_weekday = recent(day.day_of_week)
        if day.day_of_week < 4:
            sundays = recent(6)
            if len(same_weekday) < 2 or len(sundays) < 2:
                unknown.append(f"{name} {day.date()}")
                continue
            level = (
                _HOLIDAY_SUNDAY_WEIGHT * sundays.mean()
                + (1 - _HOLIDAY_SUNDAY_WEIGHT) * same_weekday.mean()
            )
            applied.append(f"{name} {day.date()} close to a usual Sunday")
        else:
            lift = _last_year_lift(history, names, day, name)
            if lift is None or len(same_weekday) < 2:
                unknown.append(f"{name} {day.date()}")
                continue
            level = lift * same_weekday.mean()
            applied.append(f"{name} {day.date()} x{lift:.2f} from last year")
        for values in quantiles:
            values[i] = float(values[i] * level / median)
    return applied, unknown


def _last_year_lift(
    history: pd.Series, names: pd.Series, day: pd.Timestamp, name: str
) -> float | None:
    window = names[day - pd.Timedelta(days=399) : day - pd.Timedelta(days=301)]
    for previous in window.index[window == name]:
        if previous.day_of_week < 4 or not history.get(previous, 0) > 0:
            continue
        before = history.reindex([previous - pd.Timedelta(weeks=k) for k in range(1, 5)]).dropna()
        if len(before) >= 2 and before.mean() > 0:
            return float(history[previous] / before.mean())
    return None


def food_shares(frame: pd.DataFrame, cutoff: pd.Timestamp) -> list[float | None]:
    future = frame.loc[frame["date"] > cutoff, "date"]
    trading = frame[(frame["date"] <= cutoff) & frame[TARGET_NET].notna()]
    labelled = trading[trading[TARGET_SHARE].notna()]
    since_first = (
        trading["date"] >= labelled["date"].min() if len(labelled) else pd.Series(dtype=bool)
    )
    if len(labelled) < MIN_SHARE_DAYS or len(labelled) < since_first.sum() * MIN_SHARE_COVERAGE:
        return [None] * len(future)
    weekday_mean = labelled.groupby(labelled["date"].dt.day_of_week)[TARGET_SHARE].mean()
    recent = labelled[labelled["date"] > cutoff - pd.Timedelta(days=28)]
    level = (
        float((recent[TARGET_SHARE] - recent["date"].dt.day_of_week.map(weekday_mean)).mean())
        if len(recent)
        else 0.0
    )
    shares: list[float | None] = []
    for day in future:
        usual = weekday_mean.get(day.day_of_week)
        shares.append(None if usual is None else float(np.clip(usual + level, 0.05, 0.95)))
    return shares
