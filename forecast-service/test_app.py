import datetime as dt

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

import app as app_module
import forecast as forecast_module
from external import ExternalFeatures
from external import (
    PUBLIC_HOLIDAY_COLUMNS,
    SCHOOL_COLUMNS,
    UNIVERSITY_COLUMNS,
    WEATHER_COLUMNS,
)
from model import TrainedModels

QUANTILES = ["0.1", "0.5", "0.9"]


def _stub_external(config, start, end, force_refresh=False):

    columns = (
        PUBLIC_HOLIDAY_COLUMNS + SCHOOL_COLUMNS + UNIVERSITY_COLUMNS + WEATHER_COLUMNS
    )
    frame = pd.DataFrame({"date": pd.date_range(start, end, freq="D")})
    for column in columns:
        frame[column] = pd.NA
    return ExternalFeatures(frame)


def _body(n: int = 60, horizon: int = 7) -> dict:

    dates = pd.date_range("2026-03-02", periods=n, freq="D")
    dow = dates.dayofweek
    net = 1000.0 + 200.0 * np.sin(2 * np.pi * dow / 7)
    share = np.clip(0.5 + 0.04 * np.sin(2 * np.pi * dow / 7), 0.05, 0.95)
    covers = 50.0 + 10.0 * dow
    return {
        "dates": [d.strftime("%Y-%m-%d") for d in dates],
        "net": [round(float(v), 2) for v in net],
        "booked_covers": [round(float(v), 2) for v in covers],
        "bookings": [float(i % 31) for i in range(n)],
        "food": [round(float(net[i] * share[i]), 2) for i in range(n)],
        "bev": [round(float(net[i] * (1 - share[i])), 2) for i in range(n)],
        "horizon": horizon,
        "quantiles": QUANTILES,
    }


def _future_book_body(n: int = 60, horizon: int = 7, trailing: int = 3) -> dict:


    dates = pd.date_range("2026-03-02", periods=n + trailing, freq="D")
    dow = dates.dayofweek
    net = 1000.0 + 200.0 * np.sin(2 * np.pi * dow / 7)
    share = np.clip(0.5 + 0.04 * np.sin(2 * np.pi * dow / 7), 0.05, 0.95)
    covers = 50.0 + 10.0 * dow
    return {
        "dates": [d.strftime("%Y-%m-%d") for d in dates],
        "net": [round(float(v), 2) for v in net[:n]] + [None] * trailing,
        "booked_covers": [round(float(v), 2) for v in covers],
        "bookings": [float(i % 31) for i in range(n + trailing)],
        "food": [round(float(net[i] * share[i]), 2) for i in range(n)] + [None] * trailing,
        "bev": [round(float(net[i] * (1 - share[i])), 2) for i in range(n)]
        + [None] * trailing,
        "horizon": horizon,
        "quantiles": QUANTILES,
    }


class FakePredictor:


    warm = True

    def __init__(self):
        self.last_call = None
        self.warmup_calls = 0

    def warmup(self):
        self.warmup_calls += 1

    def predict(
        self,
        dates,
        target,
        covariates,
        horizon,
        freq,
        quantiles,
        *,
        past_future_covariates=None,
    ):
        self.last_call = {
            "dates": dates,
            "target": target,
            "covariates": covariates,
            "horizon": horizon,
            "freq": freq,
            "quantiles": quantiles,
            "past_future_covariates": past_future_covariates,
        }
        last = dt.date.fromisoformat(dates[-1])
        future = [(last + dt.timedelta(days=i + 1)).isoformat() for i in range(horizon)]
        return future, {q: [float(i + 1) for i in range(horizon)] for q in quantiles}


@pytest.fixture
def client():
    app_module.predictor = FakePredictor()
    return TestClient(app_module.app)


def test_health(client):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "model": "timesfm-3.0", "warm": True}


def test_forecastReturnsDiagnosticsAndSplit(client, monkeypatch):
    monkeypatch.setattr(forecast_module, "build_external_features", _stub_external)

    response = client.post("/forecast", json=_body())

    assert response.status_code == 200
    body = response.json()

    rows = body["forecast"]
    assert len(rows) == 7
    first = rows[0]
    for key in ("date", "median", "p10", "p90", "food", "bev", "baseline"):
        assert key in first, f"missing forecast field {key!r}"
    assert first["median"] == 1.0
    assert first["food"] is not None
    assert first["bev"] is not None
    assert first["baseline"] is not None

    diagnostics = body["diagnostics"]
    assert diagnostics is not None
    assert diagnostics["modelVersion"] == "timesfm-3.0"
    assert diagnostics["diagnosticModel"] == "xgboost"
    assert diagnostics["validationMethod"] == "recursive-holdout-v1"
    assert diagnostics["importance"], "importance should be non-empty"
    assert diagnostics["holdoutNetXgboost"], "holdoutNetXgboost should be present"
    assert diagnostics["backtest"]["rows"], "backtest rows should be non-empty"


def test_xgboostFailureStillReturnsForecast(client, monkeypatch):
    monkeypatch.setattr(forecast_module, "build_external_features", _stub_external)

    def boom(*args, **kwargs):
        raise RuntimeError("xgboost exploded")

    monkeypatch.setattr(app_module, "train", boom)

    response = client.post("/forecast", json=_body())

    assert response.status_code == 200
    body = response.json()
    assert body["forecast"], "forecast must be non-null when the twin fails"
    assert body["diagnostics"] is None
    assert body["warnings"], "a warning must be surfaced when the twin fails"


def test_pastFutureCovariatesArePassed(client, monkeypatch):
    monkeypatch.setattr(forecast_module, "build_external_features", _stub_external)
    body = _body()

    response = client.post("/forecast", json=body)

    assert response.status_code == 200
    covariates = app_module.predictor.last_call["past_future_covariates"]
    assert covariates is not None
    assert covariates.ndim == 2
    assert covariates.shape[1] == len(body["dates"]) + body["horizon"]


def test_pickupCurveIsAcceptedAndMustCoverEveryWeekday(client, monkeypatch):
    monkeypatch.setattr(forecast_module, "build_external_features", _stub_external)
    body = _body()
    body["pickup_curve"] = [[1.0, 0.5, 0.3]] * 6 + [None]
    assert client.post("/forecast", json=body).status_code == 200

    body["pickup_curve"] = [[1.0, 0.5]] * 6
    assert client.post("/forecast", json=body).status_code == 422


def test_forecastAnchorsAtLastLabelledNetDate(client, monkeypatch):
    monkeypatch.setattr(forecast_module, "build_external_features", _stub_external)
    body = _future_book_body(n=60, horizon=7, trailing=3)

    response = client.post("/forecast", json=body)

    assert response.status_code == 200
    result = response.json()

    rows = result["forecast"]
    assert len(rows) == 7, "forecast should have exactly horizon rows, not trailing book days"


    cutoff = dt.date(2026, 4, 30)
    expected = [(cutoff + dt.timedelta(days=i + 1)).isoformat() for i in range(7)]
    assert [r["date"] for r in rows] == expected


    last_call = app_module.predictor.last_call
    assert len(last_call["dates"]) == 60
    covariates = last_call["past_future_covariates"]
    assert covariates.shape[1] == len(last_call["dates"]) + body["horizon"]


def test_prewarm_enabled_parses_env(monkeypatch):
    for value in ("true", "1", "yes", "on", "TRUE", " True "):
        monkeypatch.setenv("TIMESFM_PREWARM", value)
        assert app_module._prewarm_enabled() is True

    for value in ("false", "0", "no", "off", ""):
        monkeypatch.setenv("TIMESFM_PREWARM", value)
        assert app_module._prewarm_enabled() is False

    monkeypatch.delenv("TIMESFM_PREWARM", raising=False)
    assert app_module._prewarm_enabled() is False


def test_splitFutureUsesWeekdayShareShiftedByRecentLevel():
    history_n = 56
    dates = pd.date_range("2026-01-05", periods=history_n + 7, freq="D")
    frame = pd.DataFrame({"date": dates})
    share = np.where(frame["date"].dt.day_of_week == 0, 0.6, 0.4)
    share = share + np.where(frame.index >= history_n - 28, 0.05, 0.0)
    frame["food_share"] = np.where(frame.index < history_n, share, np.nan)
    cutoff = frame["date"].iloc[history_n - 1]
    models = TrainedModels(net_model=None, share_model=object(), features=[], share_features=[])

    shares = app_module._split_future(frame, cutoff, models)

    assert len(shares) == 7
    assert shares[0] == pytest.approx(0.65)
    assert shares[1] == pytest.approx(0.45)


def test_splitFutureStaysUnavailableWithoutEnoughClassifiedHistory():
    dates = pd.date_range("2026-01-05", periods=10, freq="D")
    frame = pd.DataFrame({"date": dates, "food_share": [0.5] * 5 + [np.nan] * 5})
    models = TrainedModels(net_model=None, share_model=None, features=[], share_features=[])

    assert app_module._split_future(frame, dates[4], models) == [None] * 5

    available = TrainedModels(net_model=None, share_model=object(), features=[], share_features=[])
    sparse = frame.assign(food_share=[0.5, np.nan, np.nan, np.nan, np.nan] + [np.nan] * 5)
    assert app_module._split_future(sparse, dates[4], available)[2] == pytest.approx(0.5)
    assert app_module._split_future(sparse, dates[4], available)[0] is None


def test_buildInternalComputesShareOverFoodPlusBev():


    request = app_module.ForecastRequest(
        dates=["2026-10-01", "2026-10-02"],
        net=[100.0, None],
        food=[60.5, None],
        bev=[49.5, None],
        horizon=1,
        quantiles=QUANTILES,
    )

    frame = app_module._build_internal(request)

    assert frame["food_share"].iloc[0] == pytest.approx(60.5 / (60.5 + 49.5))

    assert pd.isna(frame["food_share"].iloc[1])


@pytest.mark.parametrize("diagnostics_fail", [False, True])
def test_external_failures_survive_forecast_response(client, monkeypatch, diagnostics_fail):
    import external as external_module

    def unavailable(*args, **kwargs):
        raise RuntimeError("private source error must not reach the response")

    monkeypatch.setattr(external_module, "fetch_datavic_dates", unavailable)
    monkeypatch.setattr(external_module, "fetch_weather_hourly", unavailable)
    monkeypatch.setattr(external_module, "build_university_dates", unavailable)
    if diagnostics_fail:
        monkeypatch.setattr(app_module, "train", unavailable)

    response = client.post("/forecast", json=_body())
    assert response.status_code == 200
    body = response.json()
    assert body["forecast"]
    assert body["modelVersion"] == "timesfm-3.0"
    assert any("DataVic calendar unavailable" in w for w in body["warnings"])
    assert any("Weather unavailable" in w for w in body["warnings"])
    assert any("University calendar unavailable" in w for w in body["warnings"])
    assert "private source error" not in response.text
    if diagnostics_fail:
        assert body["diagnostics"] is None
        assert "XGBoost diagnostics unavailable; headline forecast retained" in body["warnings"]
    else:
        assert body["diagnostics"] is not None


def _series(key: str, n: int, start: str = "2026-10-01", trailing_missing: int = 0) -> dict:
    dates = pd.date_range(start, periods=n, freq="D")
    values = [float(1 + (i % 7)) for i in range(n - trailing_missing)] + [None] * trailing_missing
    return {"key": key, "dates": [d.strftime("%Y-%m-%d") for d in dates], "values": values}


def test_series_forecast_starts_after_last_date_and_clips_negative(client, monkeypatch):
    def negative(dates, target, covariates, horizon, freq, quantiles, *, past_future_covariates=None):
        last = dt.date.fromisoformat(dates[-1])
        future = [(last + dt.timedelta(days=i + 1)).isoformat() for i in range(horizon)]
        return future, {q: [-1.0 if q == "0.1" else 2.0] * horizon for q in quantiles}

    monkeypatch.setattr(app_module.predictor, "predict", negative)
    body = {"series": [_series("keg", 60, trailing_missing=2)], "horizon": 3, "quantiles": QUANTILES}

    response = client.post("/forecast/series", json=body)

    assert response.status_code == 200
    item = response.json()["series"][0]
    assert item["dates"] == ["2026-11-30", "2026-12-01", "2026-12-02"]
    assert item["quantiles"]["0.1"] == [0.0, 0.0, 0.0]
    assert item["quantiles"]["0.5"] == [2.0, 2.0, 2.0]


def test_series_forecast_reports_insufficient_history_without_values(client):
    body = {"series": [_series("new", 10)], "horizon": 7, "quantiles": QUANTILES}

    item = client.post("/forecast/series", json=body).json()["series"][0]

    assert item["dates"] == []
    assert item["quantiles"] == {}
    assert "insufficient history" in item["warning"]


def test_series_forecast_rejects_horizon_beyond_two_weeks(client):
    body = {"series": [_series("keg", 60)], "horizon": 15, "quantiles": QUANTILES}

    assert client.post("/forecast/series", json=body).status_code == 422


def test_series_forecast_rejects_non_consecutive_dates(client):
    series = _series("keg", 60)
    series["dates"][5] = series["dates"][4]

    body = {"series": [series], "horizon": 7, "quantiles": QUANTILES}

    assert client.post("/forecast/series", json=body).status_code == 422


def test_holidayUpliftUsesLastYearsLiftOnTheRecentWeekdayLevel():
    dates = pd.date_range("2025-09-01", "2026-11-05", freq="D")
    frame = pd.DataFrame({"date": dates, "net_revenue": 10000.0, "public_holiday_name": ""})
    frame.loc[frame["date"] == "2025-11-04", ["net_revenue", "public_holiday_name"]] = [25000.0, "Melbourne Cup"]
    frame.loc[frame["date"] == "2026-11-03", "public_holiday_name"] = "Melbourne Cup"
    frame.loc[frame["date"] == "2026-11-04", "public_holiday_name"] = "Made-up Day"
    frame.loc[frame["date"] == "2025-11-05", "public_holiday_name"] = "Closed Day"
    frame.loc[frame["date"] == "2025-11-05", "net_revenue"] = np.nan
    frame.loc[frame["date"] == "2026-11-05", "public_holiday_name"] = "Closed Day"
    cutoff = pd.Timestamp("2026-11-01")
    frame.loc[frame["date"] > cutoff, "net_revenue"] = np.nan
    median, p10, p90 = [12000.0] * 4, [9000.0] * 4, [15000.0] * 4

    notes, unknown = app_module._apply_holiday_uplift(frame, cutoff, median, p10, p90)

    assert median[1] == pytest.approx(25000.0)
    assert p10[1] == pytest.approx(9000.0 * 25000 / 12000)
    assert p90[1] == pytest.approx(15000.0 * 25000 / 12000)
    assert median[0] == median[2] == median[3] == 12000.0
    assert notes == ["Melbourne Cup 2026-11-03 x2.50"]
    assert unknown == ["Made-up Day 2026-11-04", "Closed Day 2026-11-05"]
