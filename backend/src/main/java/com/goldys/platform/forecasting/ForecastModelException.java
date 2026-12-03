package com.goldys.platform.forecasting;

public class ForecastModelException extends RuntimeException {

  public ForecastModelException(String message) {
    super(message);
  }

  public ForecastModelException(String message, Throwable cause) {
    super(message, cause);
  }
}
