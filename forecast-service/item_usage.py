from __future__ import annotations

import numpy as np
import pandas as pd

ITEM_MODEL_VERSION = "sales-share-1"
MIN_HISTORY = 28

_LEVEL_HALF_LIFE = 14
_WEEKDAY_HALF_LIFE = 84
_TYPICAL_HALF_LIFE = 56
_WEEKDAY_SHRINK = 0.5
_SALES_RESPONSE = 0.85
_RANGE_DAYS = 84
_RANGE_WIDENING = 1.2


def _ordinary(dates: pd.DatetimeIndex, holidays: pd.Series) -> np.ndarray:
    month_day = np.asarray(dates.month) * 100 + np.asarray(dates.day)
    named = holidays.reindex(dates).fillna("").to_numpy() != ""
    return ~(named | (month_day >= 1224) | (month_day <= 101))


def forecast_usage(
    dates: pd.DatetimeIndex,
    usage: np.ndarray,
    net: np.ndarray,
    holidays: pd.Series,
    sales_forecast: pd.Series,
    horizon: int,
) -> tuple[pd.DatetimeIndex, dict[str, np.ndarray]] | None:
    future = pd.date_range(dates[-1] + pd.Timedelta(days=1), periods=horizon)
    known = ~np.isnan(usage) & ~np.isnan(net) & (net > 0)
    if known.sum() < MIN_HISTORY:
        return None
    usable = known & _ordinary(dates, holidays)
    if usable.sum() < MIN_HISTORY:
        usable = known
    used, sales = usage[usable], net[usable]
    dow = np.asarray(dates.day_of_week)[usable]
    age = (len(dates) - 1 - np.flatnonzero(usable)).astype(float)
    if not (used > 0).any():
        nothing = np.zeros(horizon)
        return future, {"0.1": nothing, "0.5": nothing, "0.9": nothing}

    started = min(int(np.argmax(used > 0)), len(used) - 7)
    selling = np.arange(len(used)) >= started
    recent = 0.5 ** (age / _LEVEL_HALF_LIFE) * selling
    steady = 0.5 ** (age / _WEEKDAY_HALF_LIFE) * selling
    typical_weight = 0.5 ** (age / _TYPICAL_HALF_LIFE)
    share = (steady * used).sum() / (steady * sales).sum()
    typical = np.zeros(7)
    weekday = np.ones(7)
    for d in range(7):
        on = dow == d
        if not on.any():
            continue
        typical[d] = np.average(sales[on], weights=typical_weight[on])
        prior = _WEEKDAY_SHRINK * typical[d] * share
        weekday[d] = ((steady[on] * used[on]).sum() + prior) / (
            (steady[on] * sales[on]).sum() * share + prior + 1e-12
        )
    level = (recent * used).sum() / (recent * sales * weekday[dow]).sum()

    ahead = np.asarray(future.day_of_week)
    ordinary_sales = typical[ahead]
    expected = sales_forecast.reindex(future).to_numpy(dtype=float)
    expected = np.where(np.isnan(expected), ordinary_sales, expected)
    ratio = np.divide(
        expected, ordinary_sales, out=np.ones(horizon), where=ordinary_sales > 0
    )
    median = ordinary_sales * ratio**_SALES_RESPONSE * level * weekday[ahead]

    checked = (age < _RANGE_DAYS) & selling
    fitted = typical[dow[checked]] * level * weekday[dow[checked]]
    size = max(float(fitted.mean()), 1e-9)
    error = (used[checked] - fitted) / np.sqrt(np.maximum(fitted, 1e-9) * size)
    low, high = np.quantile(error, [0.1, 0.9]) if len(error) >= 20 else (-1.0, 1.0)
    spread = _RANGE_WIDENING * np.sqrt(median * size)
    return future, {
        "0.1": np.clip(median + min(low, 0.0) * spread, 0, None),
        "0.5": median,
        "0.9": median + max(high, 0.0) * spread,
    }
