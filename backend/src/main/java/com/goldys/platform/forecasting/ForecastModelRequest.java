package com.goldys.platform.forecasting;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record ForecastModelRequest(
    List<LocalDate> dates,
    List<BigDecimal> net,
    List<BigDecimal> bookedCovers,
    List<BigDecimal> bookings,
    List<BigDecimal> food,
    List<BigDecimal> bev,
    int horizon,
    List<String> quantiles,
    List<List<BigDecimal>> pickupCurve) {

  public ForecastModelRequest(
      List<LocalDate> dates,
      List<BigDecimal> net,
      List<BigDecimal> bookedCovers,
      List<BigDecimal> bookings,
      List<BigDecimal> food,
      List<BigDecimal> bev,
      int horizon,
      List<String> quantiles) {
    this(dates, net, bookedCovers, bookings, food, bev, horizon, quantiles, null);
  }

  public ForecastModelRequest {
    dates = java.util.List.copyOf(dates);
    net = freeze(net);
    bookedCovers = freeze(bookedCovers);
    bookings = freeze(bookings);
    food = freeze(food);
    bev = freeze(bev);
    quantiles = java.util.List.copyOf(quantiles);
    pickupCurve =
        pickupCurve == null
            ? null
            : pickupCurve.stream()
                .map(row -> row == null ? null : java.util.List.copyOf(row))
                .collect(java.util.stream.Collectors.toUnmodifiableList());
  }

  private static List<BigDecimal> freeze(List<BigDecimal> values) {
    return values == null
        ? null
        : java.util.Collections.unmodifiableList(new java.util.ArrayList<>(values));
  }
}
