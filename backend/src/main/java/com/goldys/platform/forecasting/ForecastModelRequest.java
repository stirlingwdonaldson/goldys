package com.goldys.platform.forecasting;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

@JsonIgnoreProperties(ignoreUnknown = true)
public record ForecastModelRequest(
    List<LocalDate> dates,
    List<BigDecimal> net,
    List<BigDecimal> bookedCovers,
    List<BigDecimal> food,
    List<BigDecimal> bev,
    int horizon,
    List<String> quantiles,
    List<List<BigDecimal>> pickupCurve,
    SalesHistory history) {

  public ForecastModelRequest {
    dates = List.copyOf(dates);
    net = freeze(net);
    bookedCovers = freeze(bookedCovers);
    food = freeze(food);
    bev = freeze(bev);
    quantiles = List.copyOf(quantiles);
    pickupCurve =
        pickupCurve == null
            ? null
            : pickupCurve.stream()
                .map(row -> row == null ? null : List.copyOf(row))
                .collect(Collectors.toUnmodifiableList());
  }

  private static List<BigDecimal> freeze(List<BigDecimal> values) {
    return values == null ? null : Collections.unmodifiableList(new ArrayList<>(values));
  }
}
