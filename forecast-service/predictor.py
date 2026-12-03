from __future__ import annotations

import datetime as dt
import os
from typing import Protocol

import numpy as np


class Predictor(Protocol):


    @property
    def warm(self) -> bool:
        pass

    def warmup(self) -> None:
        pass

    def predict(
        self,
        dates: list[str],
        target: list[float],
        covariates: dict[str, list[float]] | None,
        horizon: int,
        freq: str,
        quantiles: list[str],
        *,
        past_future_covariates: np.ndarray | None = None,
    ) -> tuple[list[str], dict[str, list[float]]]:
        pass


QUANTILE_HEAD = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]


def forecast_dates(last_date: str, horizon: int, freq: str) -> list[str]:

    if freq != "D":
        raise ValueError(f"unsupported frequency: {freq!r}")
    last = dt.date.fromisoformat(last_date)
    return [(last + dt.timedelta(days=i + 1)).isoformat() for i in range(horizon)]


class TimesFmPredictor:


    def __init__(self) -> None:
        self._forecaster = None

    @property
    def warm(self) -> bool:
        return self._forecaster is not None

    def warmup(self) -> None:

        self._load()

    def _load(self):
        if self._forecaster is None:

            from timesfm3 import TimesFM3Forecaster

            model = os.environ.get("TIMESFM_MODEL", "google/timesfm-3.0-pytorch")
            kwargs = {}
            if os.environ.get("TIMESFM_DEVICE"):
                kwargs["device"] = os.environ["TIMESFM_DEVICE"]
            if os.environ.get("TIMESFM_CACHE_DIR"):
                kwargs["cache_dir"] = os.environ["TIMESFM_CACHE_DIR"]
            self._forecaster = TimesFM3Forecaster.from_pretrained(model, **kwargs)
        return self._forecaster

    def predict(
        self, dates, target, covariates, horizon, freq, quantiles, *, past_future_covariates=None
    ):
        forecaster = self._load()

        context = np.asarray(target, dtype=np.float32)

        covariate_array = None
        if covariates:
            covariate_array = np.stack(
                [np.asarray(values, dtype=np.float32) for values in covariates.values()]
            )

        output = forecaster.predict(
            context,
            horizon=horizon,
            past_only_covariates=covariate_array,
            past_future_covariates=past_future_covariates,
            return_quantiles=True,
        )


        matrix = output.quantiles
        result = {
            q: [float(value) for value in matrix[:, QUANTILE_HEAD.index(float(q))]]
            for q in quantiles
        }

        return forecast_dates(dates[-1], horizon, freq), result
