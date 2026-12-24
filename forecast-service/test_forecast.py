import numpy as np
import pandas as pd
import pytest

import forecast as forecast_module
from external import (
    PUBLIC_HOLIDAY_COLUMNS,
    SCHOOL_COLUMNS,
    UNIVERSITY_COLUMNS,
    WEATHER_COLUMNS,
    Config,
    ExternalFeatures,
)

HISTORY = pd.date_range("2026-01-05", periods=28, freq="D")
TODAY = pd.Timestamp("2026-02-02")


def _stub_external(config, start, end, force_refresh=False):
    frame = pd.DataFrame({"date": pd.date_range(start, end, freq="D")})
    for column in (
        PUBLIC_HOLIDAY_COLUMNS + SCHOOL_COLUMNS + UNIVERSITY_COLUMNS + WEATHER_COLUMNS
    ):
        frame[column] = pd.NA
    return ExternalFeatures(frame)


def _with_future(covers, future: dict[str, float]) -> pd.DataFrame:
    history = pd.DataFrame({"date": HISTORY, "booked_covers": covers})
    ahead = pd.DataFrame(
        {"date": pd.to_datetime(list(future)), "booked_covers": list(future.values())}
    )
    return pd.concat([history, ahead], ignore_index=True)


def test_todays_book_still_expects_same_day_bookings():
    rows = [[1.0, 0.8, 0.7] for _ in range(7)]
    daily = _with_future(100.0, {"2026-02-02": 75.0, "2026-02-03": 60.0})

    out = forecast_module.top_up_bookings(
        daily, TODAY, forecast_module.weekday_curve_frame(rows)
    ).set_index("date")

    assert out.at[TODAY, "booked_covers"] == pytest.approx(75.0 + 0.2 * 100.0)
    assert out.at[pd.Timestamp("2026-02-03"), "booked_covers"] == pytest.approx(60 + 0.3 * 100)


def test_each_weekday_uses_its_own_pickup_and_a_missing_row_falls_back():
    rows = [[1.0] * 61 for _ in range(7)]
    rows[0] = None
    rows[1] = [1.0] + [0.2] * 60
    rows[5] = [1.0] + [0.6] * 60
    daily = _with_future(100.0, {"2026-02-09": 10.0, "2026-02-10": 20.0, "2026-02-14": 60.0})

    out = forecast_module.top_up_bookings(
        daily, TODAY, forecast_module.weekday_curve_frame(rows)
    ).set_index("date")["booked_covers"]

    assert out[pd.Timestamp("2026-02-10")] == pytest.approx(20.0 + 0.8 * 100.0)
    assert out[pd.Timestamp("2026-02-14")] == pytest.approx(60.0 + 0.4 * 100.0)
    fallback = 0.15 + 0.85 * np.exp(-8 / 7)
    assert out[pd.Timestamp("2026-02-09")] == pytest.approx(10.0 + (1 - fallback) * 100.0)


def test_a_day_without_a_book_expects_the_weekday_average():
    daily = _with_future(50.0 + 10.0 * HISTORY.day_of_week, {"2026-02-04": np.nan})

    out = forecast_module.top_up_bookings(daily, TODAY).set_index("date")

    assert out.at[pd.Timestamp("2026-02-04"), "booked_covers"] == pytest.approx(70.0)


def test_weekday_curve_frame_handles_missing_rows():
    assert forecast_module.weekday_curve_frame(None) is None
    assert forecast_module.weekday_curve_frame([None] * 7) is None
    frame = forecast_module.weekday_curve_frame([[1.0, 0.5]] + [None] * 6)
    assert frame.at[1, 0] == pytest.approx(0.5)
    assert np.isnan(frame.at[1, 3])


def test_baseline_is_the_mean_of_the_last_four_same_weekdays():
    history = pd.Series(np.arange(35.0), index=pd.date_range("2026-01-05", periods=35))

    assert forecast_module.weekday_baseline(
        history, pd.Series(pd.to_datetime(["2026-02-09", "2026-02-16"]))
    ) == [pytest.approx(np.mean([7, 14, 21, 28]))] * 2


def test_future_frame_preserves_observed_book_separately(monkeypatch):
    monkeypatch.setattr(forecast_module, "build_external_features", _stub_external)
    internal = _with_future(100.0, {"2026-02-02": np.nan})
    internal["net_revenue"] = [1000.0] * 28 + [np.nan]

    frame, cutoff, _ = forecast_module.build_future_frame(internal, Config(), horizon=1)

    row = frame.set_index("date").loc[TODAY]
    assert cutoff == HISTORY[-1]
    assert pd.isna(row.observed_booked_covers)
    assert row.booked_covers == pytest.approx(100.0)
