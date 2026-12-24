package com.goldys.platform.forecasting;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public interface SeriesForecastClient {

  int MAX_HORIZON_DAYS = 14;

  Response forecast(Request request);

  record Series(String key, List<BigDecimal> values) {
    public Series {
      values = java.util.Collections.unmodifiableList(new java.util.ArrayList<>(values));
    }
  }

  record SalesDay(LocalDate date, BigDecimal median) {}

  record Request(
      List<LocalDate> dates,
      List<BigDecimal> net,
      List<SalesDay> salesForecast,
      List<Series> series,
      int horizon) {
    public Request {
      dates = List.copyOf(dates);
      net = java.util.Collections.unmodifiableList(new java.util.ArrayList<>(net));
      salesForecast = List.copyOf(salesForecast);
      series = List.copyOf(series);
    }
  }

  record Forecast(
      String key, List<LocalDate> dates, Map<String, List<BigDecimal>> quantiles, String warning) {}

  record Response(String modelVersion, List<Forecast> series) {}
}
