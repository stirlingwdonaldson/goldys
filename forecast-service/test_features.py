import pandas as pd
import pytest

import features as features_module
from external import Config


def _base_frame() -> pd.DataFrame:


    dates = pd.date_range("2026-01-05", periods=35, freq="D")
    return pd.DataFrame(
        {
            "date": dates,
            "net_revenue": [100 + i for i in range(35)],
            "food_share": [0.5] * 35,
            "booked_covers": [40 + i for i in range(35)],
        }
    )


def _lagged_frame() -> pd.DataFrame:
    return features_module.add_lag_features(
        features_module.add_calendar_features(_base_frame()), Config()
    )


def test_lagsAreShiftedNotCentred():
    frame = _lagged_frame()

    revenue = frame["net_revenue"].to_numpy()
    lag = frame["net_revenue_lag_7"].to_numpy()


    assert pd.isna(lag[:7]).all()


    for i in range(7, len(frame)):
        assert lag[i] == revenue[i - 7]


def test_rollingWindowExcludesThePredictedDay():
    frame = _lagged_frame()


    prior = frame["net_revenue"].iloc[0:7]
    assert frame["net_revenue_roll_mean_7"].iloc[7] == pytest.approx(prior.mean())


    spiked = _base_frame()
    spiked.loc[7, "net_revenue"] = 99999.0
    spiked = features_module.add_lag_features(
        features_module.add_calendar_features(spiked), Config()
    )
    assert spiked["net_revenue_roll_mean_7"].iloc[7] == pytest.approx(prior.mean())


def test_dowMean4IsMeanOfPriorFourSameWeekdays():
    frame = _lagged_frame()


    mondays = frame[frame["day_of_week"] == 0]["net_revenue"].to_numpy()
    assert list(mondays) == [100, 107, 114, 121, 128]

    dow_mean = frame["net_revenue_dow_mean_4"].to_numpy()


    assert pd.isna(dow_mean[0])

    assert dow_mean[7] == pytest.approx(100.0)

    assert dow_mean[28] == pytest.approx((100 + 107 + 114 + 121) / 4)


    share_mean = frame["food_share_dow_mean_4"].to_numpy()
    assert pd.isna(share_mean[0])
    assert share_mean[28] == pytest.approx(0.5)


def test_noLabourColumnsAreEmitted():
    frame = _lagged_frame()


    frame["foh_labour_cost"] = 1000.0
    frame["boh_labour_cost"] = 800.0

    columns = features_module.feature_columns(frame, Config())

    assert [c for c in columns if "labour" in c] == []
