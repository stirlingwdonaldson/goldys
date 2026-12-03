package com.goldys.platform.forecasting;

public interface ForecastModelClient {

  ForecastModelResponse forecast(ForecastModelRequest request);
}
