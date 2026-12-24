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

QUANTILES = ["0.1", "0.5", "0.9"]


def _stub_external(config, start, end, force_refresh=False):

    columns = (
        PUBLIC_HOLIDAY_COLUMNS + SCHOOL_COLUMNS + UNIVERSITY_COLUMNS + WEATHER_COLUMNS
    )
    frame = pd.DataFrame({"date": pd.date_range(start, end, freq="D")})
    for column in columns:
        frame[column] = pd.NA
    return ExternalFeatures(frame)


def _no_holidays(config, start, end):
    return pd.Series("", index=pd.date_range(start, end, freq="D"))


def _body(n: int = 60, horizon: int = 7) -> dict:

    dates = pd.date_range("2026-03-02", periods=n, freq="D")
    dow = dates.day_of_week
    net = 1000.0 + 200.0 * np.sin(2 * np.pi * dow / 7)
    share = np.clip(0.5 + 0.04 * np.sin(2 * np.pi * dow / 7), 0.05, 0.95)
    covers = 50.0 + 10.0 * dow
    return {
        "dates": [d.strftime("%Y-%m-%d") for d in dates],
        "net": [round(float(v), 2) for v in net],
        "booked_covers": [round(float(v), 2) for v in covers],
        "food": [round(float(net[i] * share[i]), 2) for i in range(n)],
        "bev": [round(float(net[i] * (1 - share[i])), 2) for i in range(n)],
        "horizon": horizon,
        "quantiles": QUANTILES,
    }


def _future_book_body(n: int = 60, horizon: int = 7, trailing: int = 3) -> dict:


    dates = pd.date_range("2026-03-02", periods=n + trailing, freq="D")
    dow = dates.day_of_week
    net = 1000.0 + 200.0 * np.sin(2 * np.pi * dow / 7)
    share = np.clip(0.5 + 0.04 * np.sin(2 * np.pi * dow / 7), 0.05, 0.95)
    covers = 50.0 + 10.0 * dow
    return {
        "dates": [d.strftime("%Y-%m-%d") for d in dates],
        "net": [round(float(v), 2) for v in net[:n]] + [None] * trailing,
        "booked_covers": [round(float(v), 2) for v in covers],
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


@pytest.fixture(autouse=True)
def offline_sources(monkeypatch):
    monkeypatch.setattr(forecast_module, "build_external_features", _stub_external)
    monkeypatch.setattr(app_module, "public_holiday_names", _no_holidays)


def test_health(client):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "model": app_module.MODEL_VERSION, "warm": True}


def test_forecast_returns_the_split_and_weekday_baseline(client):
    body = _body()

    response = client.post("/forecast", json=body)

    assert response.status_code == 200
    rows = response.json()["forecast"]
    assert len(rows) == 7
    assert rows[0]["median"] == 1.0
    assert rows[0]["food"] + rows[0]["bev"] == pytest.approx(1.0)
    assert rows[0]["baseline"] == pytest.approx(body["net"][-7])
    assert rows[0]["trial"] is None


def _with_history(body: dict, days: int = 900) -> dict:
    end = pd.Timestamp(body["dates"][-1])
    dates = pd.date_range(end=end, periods=days, freq="D")
    book_dates = pd.date_range(dates[0], end + pd.Timedelta(days=14))
    net = 8000.0 + 4000.0 * dates.day_of_week.to_numpy()
    settled = 60 + 20 * book_dates.day_of_week.to_numpy()
    book = [[int(covers * (1 - lead / 20)) for lead in range(15)] for covers in settled]
    body["history"] = {
        "start": dates[0].date().isoformat(),
        "net": [float(v) for v in net],
        "booked_by_lead": book,
    }
    return body


def test_trial_model_runs_beside_the_forecast_for_two_weeks(client):
    response = client.post("/forecast", json=_with_history(_body(horizon=20)))

    body = response.json()
    trials = [row["trial"] for row in body["forecast"]]
    assert body["trialModelVersion"] == "ridge-gbm-svr-1"
    assert body["forecast"][0]["median"] == 1.0
    assert all(trial is not None for trial in trials[:14])
    assert trials[14:] == [None] * 6
    for row in body["forecast"][:14]:
        usual = 8000 + 4000 * dt.date.fromisoformat(row["date"]).weekday()
        assert row["trial"]["median"] == pytest.approx(usual, rel=0.1)
        assert row["trial"]["p10"] < row["trial"]["median"] < row["trial"]["p90"]


def test_trial_model_failure_never_costs_the_forecast(client):
    response = client.post("/forecast", json=_with_history(_body(), days=100))

    body = response.json()
    assert response.status_code == 200
    assert len(body["forecast"]) == 7
    assert body["trialModelVersion"] is None
    assert "The trial sales model didn't run; the forecast isn't affected" in body["warnings"]


def test_history_must_carry_bookings_two_weeks_past_the_sales(client):
    body = _with_history(_body())
    body["history"]["booked_by_lead"].pop()

    assert client.post("/forecast", json=body).status_code == 422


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


def test_food_shares_follow_the_weekday_shifted_by_the_recent_level():
    history_n = 56
    dates = pd.date_range("2026-01-05", periods=history_n + 7, freq="D")
    frame = pd.DataFrame({"date": dates})
    frame["net_revenue"] = np.where(frame.index < history_n, 1000.0, np.nan)
    share = np.where(frame["date"].dt.day_of_week == 0, 0.6, 0.4)
    share = share + np.where(frame.index >= history_n - 28, 0.05, 0.0)
    frame["food_share"] = np.where(frame.index < history_n, share, np.nan)

    shares = forecast_module.food_shares(frame, dates[history_n - 1])

    assert len(shares) == 7
    assert shares[0] == pytest.approx(0.65)
    assert shares[1] == pytest.approx(0.45)


@pytest.mark.parametrize("labelled,available", [(20, False), (28, True)])
def test_food_shares_need_enough_labelled_days(labelled, available):
    dates = pd.date_range("2026-01-05", periods=67, freq="D")
    frame = pd.DataFrame({"date": dates, "net_revenue": [1000.0] * 60 + [np.nan] * 7})
    frame["food_share"] = np.nan
    frame.loc[60 - labelled : 59, "food_share"] = 0.5

    shares = forecast_module.food_shares(frame, dates[59])

    assert all((share is not None) == available for share in shares)


def test_food_shares_need_most_days_since_the_first_label():
    dates = pd.date_range("2026-01-05", periods=107, freq="D")
    frame = pd.DataFrame({"date": dates, "net_revenue": [1000.0] * 100 + [np.nan] * 7})
    frame["food_share"] = np.where(frame.index % 2 == 0, 0.5, np.nan)

    assert forecast_module.food_shares(frame, dates[99]) == [None] * 7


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


def test_external_failures_survive_forecast_response(client, monkeypatch):
    import external as external_module

    def unavailable(*args, **kwargs):
        raise RuntimeError("private source error must not reach the response")

    monkeypatch.setattr(
        forecast_module, "build_external_features", external_module.build_external_features
    )
    monkeypatch.setattr(app_module, "public_holiday_names", external_module.public_holiday_names)
    monkeypatch.setattr(external_module, "fetch_datavic_dates", unavailable)
    monkeypatch.setattr(external_module, "fetch_weather_hourly", unavailable)
    monkeypatch.setattr(external_module, "build_university_dates", unavailable)

    response = client.post("/forecast", json=_body())

    assert response.status_code == 200
    body = response.json()
    assert body["forecast"]
    assert body["modelVersion"] == app_module.MODEL_VERSION
    assert any("DataVic calendar unavailable" in w for w in body["warnings"])
    assert any("Weather unavailable" in w for w in body["warnings"])
    assert any("University calendar unavailable" in w for w in body["warnings"])
    assert "private source error" not in response.text


def _items(n: int = 120, horizon: int = 7, **values) -> dict:
    dates = pd.date_range("2026-08-03", periods=n, freq="D")
    net = [10000.0 + 5000.0 * d.day_of_week for d in dates]
    series = values or {"keg": [sales / 10000 for sales in net]}
    return {
        "dates": [d.date().isoformat() for d in dates],
        "net": net,
        "series": [{"key": key, "values": list(v)} for key, v in series.items()],
        "horizon": horizon,
    }


def test_item_usage_follows_its_share_of_the_sales_forecast(client):
    body = _items()
    usual = client.post("/forecast/series", json=body).json()["series"][0]
    body["salesForecast"] = [
        {"date": day, "median": 2 * (10000 + 5000 * dt.date.fromisoformat(day).weekday())}
        for day in usual["dates"]
    ]
    busy = client.post("/forecast/series", json=body).json()

    assert busy["modelVersion"] == "sales-share-1"
    assert usual["dates"][0] == "2026-12-01"
    for day, quiet_use, busy_use in zip(
        usual["dates"], usual["quantiles"]["0.5"], busy["series"][0]["quantiles"]["0.5"]
    ):
        assert quiet_use == pytest.approx(1 + 0.5 * dt.date.fromisoformat(day).weekday(), rel=0.02)
        assert busy_use == pytest.approx(quiet_use * 2**0.85, rel=1e-6)


def test_item_ranges_are_ordered_and_never_negative(client):
    rng = np.random.default_rng(0)
    body = _items(keg=rng.poisson(0.4, 120).astype(float), unsold=[0.0] * 120)

    noisy, unsold = client.post("/forecast/series", json=body).json()["series"]

    for low, mid, high in zip(*(noisy["quantiles"][q] for q in QUANTILES)):
        assert 0 <= low <= mid <= high
    assert unsold["quantiles"]["0.5"] == [0.0] * 7


def test_item_closed_days_are_unknown_not_zero(client):
    body = _items()
    whole = client.post("/forecast/series", json=body).json()["series"][0]["quantiles"]["0.5"]
    for i in (100, 101, 102, 119):
        body["net"][i] = None
        body["series"][0]["values"][i] = None
    gaps = client.post("/forecast/series", json=body).json()["series"][0]

    assert gaps["dates"][0] == "2026-12-01"
    assert gaps["quantiles"]["0.5"] == pytest.approx(whole, rel=0.02)


def test_item_forecast_reports_insufficient_history_without_values(client):
    item = client.post("/forecast/series", json=_items(n=20)).json()["series"][0]

    assert item["dates"] == []
    assert item["quantiles"] == {}
    assert "insufficient history" in item["warning"]


def test_item_forecast_rejects_long_horizons_gaps_and_misaligned_values(client):
    assert client.post("/forecast/series", json=_items(horizon=15)).status_code == 422
    repeated = _items()
    repeated["dates"][5] = repeated["dates"][4]
    assert client.post("/forecast/series", json=repeated).status_code == 422
    short = _items()
    short["series"][0]["values"].pop()
    assert client.post("/forecast/series", json=short).status_code == 422


def _holiday_case(day: str, name: str):
    history = pd.Series(10000.0, index=pd.date_range("2025-06-01", "2026-12-20", freq="D"))
    history[history.index.day_of_week == 6] = 25000.0
    names = pd.Series("", index=pd.date_range("2025-06-01", "2027-02-01", freq="D"))
    names[pd.Timestamp(day)] = name
    return history, names, [pd.Timestamp(day)]


def test_weekday_holiday_trades_close_to_a_sunday():
    history, names, days = _holiday_case("2026-12-28", "Boxing Day")
    names[pd.Timestamp("2025-12-26")] = "Boxing Day"
    history[pd.Timestamp("2025-12-26")] = 5000.0
    quantiles = [[11000.0], [9000.0], [14000.0]]

    applied, unknown = forecast_module.apply_holidays(history, names, days, quantiles)

    assert quantiles[0][0] == pytest.approx(0.8 * 25000 + 0.2 * 10000)
    assert quantiles[1][0] == pytest.approx(9000 * 22000 / 11000)
    assert applied == ["Boxing Day 2026-12-28 close to a usual Sunday"]
    assert unknown == []


def test_friday_holiday_uses_last_years_lift_from_long_history():
    history, names, days = _holiday_case("2027-01-01", "New Year's Day")
    assert forecast_module.apply_holidays(history, names, days, [[12000.0]]) == (
        [], ["New Year's Day 2027-01-01"],
    )
    names[pd.Timestamp("2026-01-02")] = "New Year's Day"
    history[pd.Timestamp("2026-01-02")] = 18000.0
    quantiles = [[12000.0]]

    applied, unknown = forecast_module.apply_holidays(history, names, days, quantiles)

    assert quantiles == [[pytest.approx(18000.0)]]
    assert applied == ["New Year's Day 2027-01-01 x1.80 from last year"]
    assert unknown == []
