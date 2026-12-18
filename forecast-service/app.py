from __future__ import annotations

import datetime as dt
import logging
import math
import os
import threading
from contextlib import asynccontextmanager

import numpy as np
import pandas as pd
from fastapi import FastAPI
from pydantic import BaseModel, Field, model_validator

from external import SCHOOL_COLUMNS, UNIVERSITY_COLUMNS, Config
from features import (
    PUBLIC_HOLIDAY_FEATURE_COLUMNS,
    TARGET_NET,
    TARGET_SHARE,
    WEATHER_FEATURE_COLUMNS,
    add_lag_features,
    prepare_matrix,
)
from forecast import backtest, backtest_summary, build_future_frame
from model import feature_importance, train
from predictor import Predictor, TimesFmPredictor

LOGGER = logging.getLogger(__name__)

MODEL_VERSION = "timesfm-3.0"


predictor: Predictor = TimesFmPredictor()


FUTURE_KNOWN_COLUMNS = (
    ["booked_covers"]
    + PUBLIC_HOLIDAY_FEATURE_COLUMNS
    + SCHOOL_COLUMNS
    + UNIVERSITY_COLUMNS
    + WEATHER_FEATURE_COLUMNS
)


def _prewarm_enabled() -> bool:
    return os.environ.get("TIMESFM_PREWARM", "false").strip().lower() in ("1", "true", "yes", "on")


@asynccontextmanager
async def lifespan(app: FastAPI):


    if _prewarm_enabled():
        threading.Thread(target=predictor.warmup, name="timesfm-prewarm", daemon=True).start()
    yield


app = FastAPI(title="TimesFM inference service", version=MODEL_VERSION, lifespan=lifespan)


class ForecastRequest(BaseModel):
    dates: list[str]
    net: list[float | None]
    booked_covers: list[float | None] | None = None
    bookings: list[float | None] | None = None
    food: list[float | None] | None = None
    bev: list[float | None] | None = None
    horizon: int = Field(gt=0)
    quantiles: list[str]
    pickup_curve: list[list[float | None] | None] | None = None

    @model_validator(mode="after")
    def _aligned_lengths(self) -> "ForecastRequest":
        if self.pickup_curve is not None and len(self.pickup_curve) != 7:
            raise ValueError("pickup_curve must have one row per weekday")
        n = len(self.dates)
        for name in ("net", "booked_covers", "bookings", "food", "bev"):
            values = getattr(self, name)
            if values is not None and len(values) != n:
                raise ValueError(f"{name} length must equal dates length")
        return self


class ForecastDay(BaseModel):
    date: str
    median: float | None = None
    p10: float | None = None
    p90: float | None = None
    food: float | None = None
    bev: float | None = None
    baseline: float | None = None
    bookedCovers: float | None = None
    observedBookedCovers: float | None = None
    publicHoliday: int | None = None
    publicHolidayName: str | None = None
    publicHolidayEve: int | None = None
    dayAfterPublicHoliday: int | None = None
    schoolHoliday: int | None = None
    uniInSession: int | None = None
    serviceTempMaxC: float | None = None
    serviceRainMm: float | None = None
    weatherSource: str | None = None


class ForecastResponse(BaseModel):
    modelVersion: str = MODEL_VERSION
    forecast: list[ForecastDay]
    diagnostics: dict | None = None
    warnings: list[str] = Field(default_factory=list)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "model": MODEL_VERSION, "warm": predictor.warm}


@app.post("/forecast")
def forecast(request: ForecastRequest) -> ForecastResponse:
    config = Config()
    internal = _build_internal(request)


    frame, cutoff, external_warnings = build_future_frame(
        internal, config, horizon=request.horizon, pickup_curve=request.pickup_curve
    )
    lagged = add_lag_features(frame, config)


    cutoff_index = max(i for i, value in enumerate(request.net) if value is not None)
    history_dates = request.dates[: cutoff_index + 1]
    target = [_nan_if_none(value) for value in request.net[: cutoff_index + 1]]
    past_future = _future_known_covariates(frame)
    future_dates, quantiles = predictor.predict(
        history_dates,
        target,
        None,
        request.horizon,
        "D",
        request.quantiles,
        past_future_covariates=past_future,
    )

    median_values = list(quantiles.get("0.5", []))
    p10_values = list(quantiles.get("0.1", []))
    p90_values = list(quantiles.get("0.9", []))
    holiday_notes, unknown_holidays = _apply_holiday_uplift(
        frame, cutoff, median_values, p10_values, p90_values
    )


    diagnostics: dict | None = None
    shares: list[float | None] = [None] * len(future_dates)
    warnings: list[str] = list(external_warnings)
    if holiday_notes:
        warnings.append("Public holidays set from last year's lift: " + "; ".join(holiday_notes))
    if unknown_holidays:
        warnings.append(
            "No trading last year to base these on, so forecast as ordinary days: "
            + "; ".join(unknown_holidays)
        )
    try:
        models = train(lagged, config)
        importance = feature_importance(models)
        bt = backtest(lagged, models)
        summary = backtest_summary(bt)
        shares = _split_future(frame, cutoff, models)
        diagnostics = _build_diagnostics(models, importance, bt, summary)
        warnings.extend(models.warnings)
    except Exception as exc:  # noqa: BLE001 - the twin is a diagnostic, not the forecast
        LOGGER.warning("XGBoost twin failed; returning the TimesFM forecast only: %s", exc)
        warnings.append("XGBoost diagnostics unavailable; headline forecast retained")

    future_frame = lagged[lagged["date"] > cutoff].sort_values("date").reset_index(drop=True)
    rows = [
        _build_day(future_dates, i, future_frame, shares, median_values, p10_values, p90_values)
        for i in range(len(future_dates))
    ]

    return ForecastResponse(forecast=rows, diagnostics=diagnostics, warnings=warnings)


MAX_SERIES_HORIZON = 14
MIN_SERIES_HISTORY = 28
MAX_SERIES = 50


class SeriesInput(BaseModel):
    key: str = Field(min_length=1, max_length=255)
    dates: list[str] = Field(min_length=1)
    values: list[float | None]

    @model_validator(mode="after")
    def _aligned(self) -> "SeriesInput":
        if len(self.values) != len(self.dates):
            raise ValueError("values length must equal dates length")
        parsed = [dt.date.fromisoformat(d) for d in self.dates]
        if any((b - a).days != 1 for a, b in zip(parsed, parsed[1:])):
            raise ValueError("dates must be consecutive days")
        return self


class SeriesForecastRequest(BaseModel):
    series: list[SeriesInput] = Field(min_length=1, max_length=MAX_SERIES)
    horizon: int = Field(gt=0, le=MAX_SERIES_HORIZON)
    quantiles: list[str]


class SeriesForecast(BaseModel):
    key: str
    dates: list[str] = Field(default_factory=list)
    quantiles: dict[str, list[float]] = Field(default_factory=dict)
    warning: str | None = None


class SeriesForecastResponse(BaseModel):
    modelVersion: str = MODEL_VERSION
    series: list[SeriesForecast]


@app.post("/forecast/series")
def forecast_series(request: SeriesForecastRequest) -> SeriesForecastResponse:
    return SeriesForecastResponse(
        series=[_forecast_one(item, request.horizon, request.quantiles) for item in request.series]
    )


def _forecast_one(item: SeriesInput, horizon: int, quantiles: list[str]) -> SeriesForecast:
    known = [i for i, value in enumerate(item.values) if value is not None]
    if len(known) < MIN_SERIES_HISTORY:
        return SeriesForecast(
            key=item.key,
            warning=f"insufficient history: {len(known)} days (need {MIN_SERIES_HISTORY})",
        )
    cutoff = known[-1]
    gap = len(item.dates) - 1 - cutoff
    context = [_nan_if_none(value) for value in item.values[: cutoff + 1]]
    dates, predicted = predictor.predict(
        item.dates[: cutoff + 1], context, None, horizon + gap, "D", quantiles
    )
    clipped = {q: [max(0.0, float(v)) for v in values[gap:]] for q, values in predicted.items()}
    return SeriesForecast(key=item.key, dates=list(dates[gap:]), quantiles=clipped)


def _build_internal(request: ForecastRequest) -> pd.DataFrame:


    frame = pd.DataFrame({"date": pd.to_datetime(request.dates)})
    frame[TARGET_NET] = [_nan_if_none(value) for value in request.net]
    frame["booked_covers"] = (
        [_nan_if_none(value) for value in request.booked_covers]
        if request.booked_covers is not None
        else np.nan
    )
    frame["food_revenue"] = (
        [_nan_if_none(value) for value in request.food] if request.food is not None else np.nan
    )
    frame["bev_revenue"] = (
        [_nan_if_none(value) for value in request.bev] if request.bev is not None else np.nan
    )
    if request.bookings is not None:
        frame["bookings"] = [_nan_if_none(value) for value in request.bookings]


    food = frame["food_revenue"]
    bev = frame["bev_revenue"]
    denom = food + bev
    with np.errstate(divide="ignore", invalid="ignore"):
        frame[TARGET_SHARE] = (food / denom).where(denom.notna() & (denom != 0))
    return frame


def _future_known_covariates(frame: pd.DataFrame) -> np.ndarray:


    columns = [c for c in FUTURE_KNOWN_COLUMNS if c in frame.columns]
    matrix = frame[columns].apply(pd.to_numeric, errors="coerce").to_numpy(dtype=np.float32)
    return matrix.T


def _apply_holiday_uplift(
    frame: pd.DataFrame,
    cutoff: pd.Timestamp,
    median_values: list,
    p10_values: list,
    p90_values: list,
) -> tuple[list[str], list[str]]:
    history = frame.loc[frame["date"] <= cutoff].set_index("date")[TARGET_NET].dropna()
    names = frame.set_index("date")["public_holiday_name"].fillna("")
    future = frame.loc[frame["date"] > cutoff, "date"].sort_values().reset_index(drop=True)
    notes: list[str] = []
    unknown: list[str] = []
    for i, day in enumerate(future):
        name = names.get(day, "")
        median = _nan_if_none(_at(median_values, i))
        if not name or not np.isfinite(median) or median <= 0:
            continue
        previous = [
            d for d, n in names.items()
            if n == name and day - pd.Timedelta(days=400) < d < day - pd.Timedelta(days=300)
        ]
        if not previous or previous[0] not in history.index or history[previous[0]] <= 0:
            unknown.append(f"{name} {day.date()}")
            continue
        before = history.reindex([previous[0] - pd.Timedelta(weeks=k) for k in range(1, 5)]).dropna()
        same_weekday = history[history.index.day_of_week == day.day_of_week].iloc[-4:]
        if len(before) < 2 or len(same_weekday) < 2 or before.mean() <= 0:
            continue
        lift = float(history[previous[0]] / before.mean())
        ratio = lift * float(same_weekday.mean()) / median
        for values in (median_values, p10_values, p90_values):
            if i < len(values) and values[i] is not None:
                values[i] = float(values[i]) * ratio
        notes.append(f"{name} {day.date()} x{lift:.2f}")
    return notes, unknown


def _split_future(
    frame: pd.DataFrame,
    cutoff: pd.Timestamp,
    models,
) -> list[float | None]:
    future_dates = frame.loc[frame["date"] > cutoff, "date"].sort_values()
    if models.share_model is None:
        return [None] * len(future_dates)
    history = frame[(frame["date"] <= cutoff) & frame[TARGET_SHARE].notna()]
    weekday_mean = history.groupby(history["date"].dt.day_of_week)[TARGET_SHARE].mean()
    recent = history[history["date"] > cutoff - pd.Timedelta(days=28)]
    level = (
        float((recent[TARGET_SHARE] - recent["date"].dt.day_of_week.map(weekday_mean)).mean())
        if not recent.empty
        else 0.0
    )
    shares: list[float | None] = []
    for target_date in future_dates:
        base = weekday_mean.get(target_date.day_of_week)
        shares.append(None if base is None else float(np.clip(base + level, 0.05, 0.95)))
    return shares


def _build_day(
    future_dates: list[str],
    index: int,
    future_frame: pd.DataFrame,
    shares: list[float | None],
    median_values: list[float],
    p10_values: list[float],
    p90_values: list[float],
) -> ForecastDay:
    row = future_frame.iloc[index] if index < len(future_frame) else None
    share = shares[index] if index < len(shares) else None

    median = _num(_at(median_values, index))
    p10 = _num(_at(p10_values, index))
    p90 = _num(_at(p90_values, index))

    food = _num(median * share) if median is not None and share is not None else None
    bev = _num(median * (1 - share)) if median is not None and share is not None else None

    return ForecastDay(
        date=future_dates[index],
        median=median,
        p10=p10,
        p90=p90,
        food=food,
        bev=bev,
        baseline=_num(_field(row, "net_revenue_dow_mean_4")),
        bookedCovers=_num(_field(row, "booked_covers")),
        observedBookedCovers=_num(_field(row, "observed_booked_covers")),
        publicHoliday=_flag(_field(row, "public_holiday")),
        publicHolidayName=_string(_field(row, "public_holiday_name")),
        publicHolidayEve=_flag(_field(row, "public_holiday_eve")),
        dayAfterPublicHoliday=_flag(_field(row, "day_after_public_holiday")),
        schoolHoliday=_flag(_field(row, "school_holiday")),
        uniInSession=_flag(_field(row, "uni_in_session")),
        serviceTempMaxC=_num(_field(row, "service_temp_max_c")),
        serviceRainMm=_num(_field(row, "service_rain_mm")),
        weatherSource=_string(_field(row, "weather_source")),
    )


_BACKTEST_RENAME = {
    "date": "date",
    "day": "day",
    "actual_net_revenue": "actualNet",
    "predicted_net_revenue": "predictedNet",
    "error": "error",
    "abs_pct_error": "absPctError",
    "actual_food_revenue": "actualFood",
    "predicted_food_revenue": "predictedFood",
    "actual_bev_revenue": "actualBev",
    "predicted_bev_revenue": "predictedBev",
    "baseline_net_revenue": "baselineNet",
}

_WEEKDAY_RENAME = {
    "day": "day",
    "n": "n",
    "mae": "mae",
    "mape": "mape",
    "mean_actual": "meanActual",
    "mean_predicted": "meanPredicted",
}


def _build_diagnostics(models, importance: pd.DataFrame, bt: pd.DataFrame, summary: dict) -> dict:
    metrics = models.metrics
    return {
        "modelVersion": MODEL_VERSION,
        "diagnosticModel": "xgboost",
        "validationMethod": "recursive-holdout-v1",
        "trainedRows": models.trained_rows,
        "reliable": models.reliable,
        "warnings": list(models.warnings),
        "features": list(models.features),
        "shareFeatures": list(models.share_features),
        "holdoutNetXgboost": _metrics_jsonable(metrics.get("holdout_net_xgboost")),
        "holdoutNetBaseline": _metrics_jsonable(metrics.get("holdout_net_baseline")),
        "holdoutFood": _metrics_jsonable(metrics.get("holdout_food")),
        "holdoutBev": _metrics_jsonable(metrics.get("holdout_bev")),
        "cvNetXgboost": _metrics_jsonable(metrics.get("cv_net_xgboost")),
        "cvNetBaseline": _metrics_jsonable(metrics.get("cv_net_baseline")),
        "beatsBaseline": _beats_baseline(metrics),
        "importance": _records(importance),
        "backtest": {
            "rows": _records(bt, _BACKTEST_RENAME),
            "byWeekday": _records(summary.get("by_weekday"), _WEEKDAY_RENAME),
            "residualMean": _jsonable(summary.get("residual_mean")),
            "residualStd": _jsonable(summary.get("residual_std")),
            "worstDays": _records(summary.get("worst_days"), _BACKTEST_RENAME),
        },
    }


def _beats_baseline(metrics: dict) -> bool | None:


    if "cv_net_xgboost" in metrics and "cv_net_baseline" in metrics:
        model_key, baseline_key = "cv_net_xgboost", "cv_net_baseline"
    elif "holdout_net_xgboost" in metrics and "holdout_net_baseline" in metrics:
        model_key, baseline_key = "holdout_net_xgboost", "holdout_net_baseline"
    else:
        return None

    model_mae = metrics[model_key].get("mae")
    baseline_mae = metrics[baseline_key].get("mae")
    if (
        model_mae is None
        or baseline_mae is None
        or (isinstance(model_mae, float) and math.isnan(model_mae))
        or (isinstance(baseline_mae, float) and math.isnan(baseline_mae))
    ):
        return None
    return model_mae <= baseline_mae


def _metrics_jsonable(metrics: dict | None) -> dict | None:
    if metrics is None:
        return None
    return {key: _jsonable(value) for key, value in metrics.items()}


def _records(frame: pd.DataFrame | None, rename: dict[str, str] | None = None) -> list[dict]:
    if frame is None or frame.empty:
        return []
    rename = rename or {}
    records = []
    for _, row in frame.iterrows():
        records.append({rename.get(col, col): _jsonable(row[col]) for col in frame.columns})
    return records


def _at(values: list, index: int):
    return values[index] if values is not None and index < len(values) else None


def _field(row, name: str):
    if row is None or name not in row.index:
        return None
    return row[name]


def _num(value) -> float | None:
    if value is None:
        return None
    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass
    return float(value)


def _flag(value) -> int | None:
    if value is None:
        return None
    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass
    return int(value)


def _string(value) -> str | None:
    if value is None:
        return None
    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass
    return str(value)


def _jsonable(value):
    if isinstance(value, (pd.Timestamp, dt.datetime, dt.date)):
        return pd.Timestamp(value).date().isoformat()
    if value is None:
        return None
    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass
    if isinstance(value, (np.floating, np.integer, np.bool_)):
        return value.item()
    if isinstance(value, float):
        return None if math.isnan(value) else value
    if isinstance(value, (str, int, bool)):
        return value
    return value


def _nan_if_none(value: float | None) -> float:
    return float("nan") if value is None else value
