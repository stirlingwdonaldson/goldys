package com.goldys.platform.forecasting;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** Univariate daily forecasts for several series from the TimesFM service. */
public interface SeriesForecastClient {

  /** The service rejects longer horizons; item forecasts are operational and two weeks at most. */
  int MAX_HORIZON_DAYS = 14;

  Response forecast(Request request);

  record Series(String key, List<LocalDate> dates, List<BigDecimal> values) {
    public Series {
      dates = List.copyOf(dates);
      values = java.util.Collections.unmodifiableList(new java.util.ArrayList<>(values));
    }
  }

  record Request(List<Series> series, int horizon, List<String> quantiles) {
    public Request {
      series = List.copyOf(series);
      quantiles = List.copyOf(quantiles);
    }
  }

  record Forecast(
      String key, List<LocalDate> dates, Map<String, List<BigDecimal>> quantiles, String warning) {}

  record Response(String modelVersion, List<Forecast> series) {}
}
