from __future__ import annotations

import logging

import numpy as np
import pandas as pd

from external import (
    SCHOOL_COLUMNS,
    UNIVERSITY_COLUMNS,
    WEATHER_COLUMNS,
    Config,
    build_external_features,
)

LOGGER = logging.getLogger(__name__)

TARGET_NET = "net_revenue"
TARGET_SHARE = "food_share"

CALENDAR_FEATURES = [
    "day_of_week",
    "is_weekend",
    "is_friday",
    "is_saturday",
    "day_of_month",
    "month",
    "week_of_year_sin",
    "week_of_year_cos",
    "days_to_month_end",
]

CATEGORICAL_FEATURES = ["day_of_week", "month"]


PUBLIC_HOLIDAY_FEATURE_COLUMNS = [
    "public_holiday",
    "public_holiday_eve",
    "day_after_public_holiday",
]


WEATHER_FEATURE_COLUMNS = [c for c in WEATHER_COLUMNS if c != "weather_source"]


def add_calendar_features(frame: pd.DataFrame) -> pd.DataFrame:
    result = frame.copy()
    dates = pd.to_datetime(result["date"])

    result["day_of_week"] = dates.dt.dayofweek.astype("int16")
    result["is_weekend"] = dates.dt.dayofweek.isin([4, 5, 6]).astype("int8")
    result["is_friday"] = (dates.dt.dayofweek == 4).astype("int8")
    result["is_saturday"] = (dates.dt.dayofweek == 5).astype("int8")
    result["day_of_month"] = dates.dt.day.astype("int16")
    result["month"] = dates.dt.month.astype("int16")


    day_of_year = dates.dt.dayofyear
    angle = 2 * np.pi * day_of_year / 365.25
    result["week_of_year_sin"] = np.sin(angle)
    result["week_of_year_cos"] = np.cos(angle)

    result["days_to_month_end"] = (dates.dt.days_in_month - dates.dt.day).astype("int16")
    return result


def add_lag_features(frame: pd.DataFrame, config: Config) -> pd.DataFrame:


    result = frame.sort_values("date").copy()

    lags = list(config.get("features.revenue_lags", [7, 14]))
    windows = list(config.get("features.revenue_rolling_windows", [7, 28]))

    for lag in lags:
        result[f"net_revenue_lag_{lag}"] = result[TARGET_NET].shift(lag)

    for window in windows:

        shifted = result[TARGET_NET].shift(1)
        result[f"net_revenue_roll_mean_{window}"] = shifted.rolling(
            window, min_periods=max(2, window // 4)
        ).mean()
        result[f"food_share_roll_mean_{window}"] = (
            result[TARGET_SHARE].shift(1).rolling(window, min_periods=2).mean()
        )


    result["net_revenue_dow_mean_4"] = (
        result.groupby("day_of_week")[TARGET_NET]
        .transform(lambda s: s.shift(1).rolling(4, min_periods=1).mean())
    )
    result["food_share_dow_mean_4"] = (
        result.groupby("day_of_week")[TARGET_SHARE]
        .transform(lambda s: s.shift(1).rolling(4, min_periods=1).mean())
    )


    return result


def assemble_dataset(
    internal: pd.DataFrame,
    config: Config,
    *,
    end: pd.Timestamp | None = None,
    force_refresh: bool = False,
) -> pd.DataFrame:


    if internal.empty:
        raise ValueError("Internal data is empty — nothing to model")

    history_start = pd.Timestamp(config.get("data.history_start", "2025-01-01"))
    start = min(history_start, internal["date"].min())
    end = pd.Timestamp(end) if end is not None else internal["date"].max()
    end = max(end, internal["date"].max())

    spine = pd.DataFrame({"date": pd.date_range(start, end, freq="D")})
    frame = spine.merge(internal, on="date", how="left")

    external = build_external_features(config, start, end, force_refresh=force_refresh)
    frame = frame.merge(external.frame, on="date", how="left")

    frame = add_calendar_features(frame)
    frame = add_lag_features(frame, config)


    frame = frame[frame["date"] >= internal["date"].min()].reset_index(drop=True)
    return frame


def booked_covers_coverage(frame: pd.DataFrame) -> float:

    if "booked_covers" not in frame.columns or TARGET_NET not in frame.columns:
        return 0.0
    labelled = frame[frame[TARGET_NET].notna()]
    if labelled.empty:
        return 0.0
    return float(labelled["booked_covers"].notna().mean())


def _booked_covers_enabled(frame: pd.DataFrame, config: Config) -> bool:


    setting = config.get("features.include_booked_covers", True)
    if isinstance(setting, str) and setting.lower() == "force":
        return True
    if not setting:
        return False

    threshold = float(config.get("features.booked_covers_min_coverage", 0.45))
    coverage = booked_covers_coverage(frame)
    if coverage >= threshold:
        return True

    LOGGER.warning(
        "Booked covers present on only %.1f%% of trading days (need %.0f%% to be "
        "useful) — excluding them from the model. Backfill the booked_covers "
        "column and this switches itself on. Override with "
        "features.include_booked_covers: force.",
        coverage * 100,
        threshold * 100,
    )
    return False


def feature_columns(frame: pd.DataFrame, config: Config) -> list[str]:

    columns = list(CALENDAR_FEATURES)
    columns += PUBLIC_HOLIDAY_FEATURE_COLUMNS

    if config.get("features.include_school", True):
        columns += list(SCHOOL_COLUMNS)

    if config.get("features.include_university", True):
        columns += list(UNIVERSITY_COLUMNS)

    if config.get("features.include_weather", True):
        columns += WEATHER_FEATURE_COLUMNS

    if _booked_covers_enabled(frame, config):
        columns.append("booked_covers")

    columns += [c for c in frame.columns if "_lag_" in c or "_roll_" in c]
    columns += [c for c in frame.columns if c.endswith("_dow_mean_4")]

    present = [c for c in dict.fromkeys(columns) if c in frame.columns]


    excluded = set(config.get("features.exclude", []) or [])
    unknown = excluded - set(present)
    if unknown:
        LOGGER.debug(
            "features.exclude lists unknown columns: %s", ", ".join(sorted(unknown))
        )
    present = [c for c in present if c not in excluded]


    usable = [c for c in present if frame[c].notna().any()]
    dropped = sorted(set(present) - set(usable))
    if dropped:
        LOGGER.info("Dropping all-null features: %s", ", ".join(dropped))


    labelled = frame[frame[TARGET_NET].notna()] if TARGET_NET in frame else frame
    constant = [c for c in usable if labelled[c].nunique(dropna=True) <= 1]
    if constant:
        LOGGER.info("Dropping constant features: %s", ", ".join(sorted(constant)))
        usable = [c for c in usable if c not in constant]


    return usable


def prepare_matrix(frame: pd.DataFrame, columns: list[str]) -> pd.DataFrame:

    matrix = frame[columns].copy()
    for column in matrix.columns:
        matrix[column] = pd.to_numeric(matrix[column], errors="coerce")
    return matrix.astype("float64")
