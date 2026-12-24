from __future__ import annotations

import datetime as dt
import logging
import os
import threading
from contextlib import asynccontextmanager

import numpy as np
import pandas as pd
from fastapi import FastAPI
from pydantic import BaseModel, Field, model_validator

from external import SCHOOL_COLUMNS, UNIVERSITY_COLUMNS, Config, public_holiday_names
from forecast import (
    PUBLIC_HOLIDAY_FEATURE_COLUMNS,
    TARGET_NET,
    TARGET_SHARE,
    WEATHER_FEATURE_COLUMNS,
    apply_holidays,
    build_future_frame,
    food_shares,
    weekday_baseline,
)
from item_usage import ITEM_MODEL_VERSION, forecast_usage
from predictor import Predictor, TimesFmPredictor
from sales_model import HORIZON as TRIAL_HORIZON
from sales_model import SALES_MODEL_VERSION, forecast_sales

LOGGER = logging.getLogger(__name__)

MODEL_VERSION = "timesfm-3.0-r2"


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


class SalesHistory(BaseModel):
    start: dt.date
    net: list[float | None] = Field(min_length=1)
    booked_by_lead: list[list[int]]

    @model_validator(mode="after")
    def _covers_the_horizon(self) -> "SalesHistory":
        if len(self.booked_by_lead) != len(self.net) + TRIAL_HORIZON:
            raise ValueError("booked_by_lead must run two weeks past the sales history")
        if any(len(row) != TRIAL_HORIZON + 1 for row in self.booked_by_lead):
            raise ValueError("booked_by_lead needs covers for leads 0 to 14")
        return self


class ForecastRequest(BaseModel):
    dates: list[str]
    net: list[float | None]
    booked_covers: list[float | None] | None = None
    food: list[float | None] | None = None
    bev: list[float | None] | None = None
    horizon: int = Field(gt=0)
    quantiles: list[str]
    pickup_curve: list[list[float | None] | None] | None = None
    history: SalesHistory | None = None

    @model_validator(mode="after")
    def _aligned_lengths(self) -> "ForecastRequest":
        if self.pickup_curve is not None and len(self.pickup_curve) != 7:
            raise ValueError("pickup_curve must have one row per weekday")
        n = len(self.dates)
        for name in ("net", "booked_covers", "food", "bev"):
            values = getattr(self, name)
            if values is not None and len(values) != n:
                raise ValueError(f"{name} length must equal dates length")
        return self


class TrialForecast(BaseModel):
    median: float
    p10: float
    p90: float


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
    trial: TrialForecast | None = None


class ForecastResponse(BaseModel):
    modelVersion: str = MODEL_VERSION
    forecast: list[ForecastDay]
    trialModelVersion: str | None = None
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
    cutoff_index = max(i for i, value in enumerate(request.net) if value is not None)
    future_dates, quantiles = predictor.predict(
        request.dates[: cutoff_index + 1],
        [_nan_if_none(value) for value in request.net[: cutoff_index + 1]],
        None,
        request.horizon,
        "D",
        request.quantiles,
        past_future_covariates=_future_known_covariates(frame),
    )
    median, p10, p90 = (list(quantiles[q]) for q in ("0.5", "0.1", "0.9"))
    days = [pd.Timestamp(day) for day in future_dates]

    sales = _sales_series(request).loc[:cutoff]
    holidays_to = max(days[-1], cutoff + pd.Timedelta(days=TRIAL_HORIZON))
    holidays = public_holiday_names(config, sales.index[0], holidays_to)
    applied, unknown = apply_holidays(sales.dropna(), holidays, days, [median, p10, p90])
    warnings = list(external_warnings)
    if applied:
        warnings.append("Public holidays adjusted: " + "; ".join(applied))
    if unknown:
        warnings.append(
            "No trading last year to base these on, so forecast as ordinary days: "
            + "; ".join(unknown)
        )
    shares = food_shares(frame, cutoff)
    if all(share is None for share in shares):
        warnings.append(
            "Food/beverage split unavailable: insufficient classified sales history."
        )
    trial = _trial_forecast(request, cutoff, holidays, warnings)

    future_frame = frame[frame["date"] > cutoff].sort_values("date").reset_index(drop=True)
    future_frame["baseline"] = weekday_baseline(sales.dropna(), future_frame["date"])
    return ForecastResponse(
        forecast=[
            _build_day(day, future_frame.iloc[i], shares[i], median[i], p10[i], p90[i], trial)
            for i, day in enumerate(future_dates)
        ],
        trialModelVersion=SALES_MODEL_VERSION if trial else None,
        warnings=warnings,
    )


def _sales_series(request: ForecastRequest) -> pd.Series:
    if request.history is None:
        index, net = pd.to_datetime(request.dates), request.net
    else:
        net = request.history.net
        index = pd.date_range(request.history.start, periods=len(net), freq="D")
    return pd.Series([_nan_if_none(value) for value in net], index=index, dtype="float64")


def _trial_forecast(
    request: ForecastRequest, cutoff: pd.Timestamp, holidays: pd.Series, warnings: list[str]
) -> dict[str, TrialForecast]:
    if request.history is None:
        return {}
    try:
        known = _sales_series(request).loc[:cutoff]
        index = pd.date_range(known.index[0], cutoff + pd.Timedelta(days=TRIAL_HORIZON))
        book = np.asarray(request.history.booked_by_lead[: len(index)], dtype=float)
        predicted = forecast_sales(known.reindex(index), book, holidays.reindex(index))
    except Exception as exc:
        LOGGER.warning("Trial sales model failed: %s", exc)
        warnings.append("The trial sales model didn't run; the forecast isn't affected")
        return {}
    return {
        row.date.date().isoformat(): TrialForecast(median=row.median, p10=row.p10, p90=row.p90)
        for row in predicted.itertuples(index=False)
    }


MAX_SERIES_HORIZON = 14
MAX_SERIES = 50


class SalesForecastDay(BaseModel):
    date: dt.date
    median: float


class SeriesInput(BaseModel):
    key: str = Field(min_length=1, max_length=255)
    values: list[float | None]


class SeriesForecastRequest(BaseModel):
    dates: list[dt.date] = Field(min_length=1)
    net: list[float | None]
    salesForecast: list[SalesForecastDay] = Field(default_factory=list)
    series: list[SeriesInput] = Field(min_length=1, max_length=MAX_SERIES)
    horizon: int = Field(gt=0, le=MAX_SERIES_HORIZON)

    @model_validator(mode="after")
    def _aligned(self) -> "SeriesForecastRequest":
        if any((b - a).days != 1 for a, b in zip(self.dates, self.dates[1:])):
            raise ValueError("dates must be consecutive days")
        if any(len(v) != len(self.dates) for v in (self.net, *(s.values for s in self.series))):
            raise ValueError("values length must equal dates length")
        return self


class SeriesForecast(BaseModel):
    key: str
    dates: list[dt.date] = Field(default_factory=list)
    quantiles: dict[str, list[float]] = Field(default_factory=dict)
    warning: str | None = None


class SeriesForecastResponse(BaseModel):
    modelVersion: str = ITEM_MODEL_VERSION
    series: list[SeriesForecast]


@app.post("/forecast/series")
def forecast_series(request: SeriesForecastRequest) -> SeriesForecastResponse:
    dates = pd.DatetimeIndex(request.dates)
    holidays = public_holiday_names(Config(), dates[0], dates[-1])
    net = np.array([_nan_if_none(value) for value in request.net], dtype=float)
    sales = pd.Series(
        {pd.Timestamp(day.date): day.median for day in request.salesForecast}, dtype="float64"
    )
    results = []
    for item in request.series:
        values = np.array([_nan_if_none(value) for value in item.values], dtype=float)
        predicted = forecast_usage(dates, values, net, holidays, sales, request.horizon)
        if predicted is None:
            results.append(SeriesForecast(key=item.key, warning="insufficient history"))
            continue
        future, quantiles = predicted
        results.append(
            SeriesForecast(
                key=item.key,
                dates=[day.date() for day in future],
                quantiles={q: v.tolist() for q, v in quantiles.items()},
            )
        )
    return SeriesForecastResponse(series=results)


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


def _build_day(
    date: str,
    row: pd.Series,
    share: float | None,
    median: float,
    p10: float,
    p90: float,
    trial: dict[str, TrialForecast],
) -> ForecastDay:
    median = _num(median)
    split = median is not None and share is not None
    return ForecastDay(
        date=date,
        median=median,
        p10=_num(p10),
        p90=_num(p90),
        food=median * share if split else None,
        bev=median * (1 - share) if split else None,
        baseline=_num(row["baseline"]),
        bookedCovers=_num(row["booked_covers"]),
        observedBookedCovers=_num(row["observed_booked_covers"]),
        publicHoliday=_flag(row["public_holiday"]),
        publicHolidayName=_string(row["public_holiday_name"]),
        publicHolidayEve=_flag(row["public_holiday_eve"]),
        dayAfterPublicHoliday=_flag(row["day_after_public_holiday"]),
        schoolHoliday=_flag(row["school_holiday"]),
        uniInSession=_flag(row["uni_in_session"]),
        serviceTempMaxC=_num(row["service_temp_max_c"]),
        serviceRainMm=_num(row["service_rain_mm"]),
        weatherSource=_string(row["weather_source"]),
        trial=trial.get(date),
    )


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


def _nan_if_none(value: float | None) -> float:
    return float("nan") if value is None else value
