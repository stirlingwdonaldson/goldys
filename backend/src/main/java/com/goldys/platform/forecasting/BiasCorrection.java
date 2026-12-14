package com.goldys.platform.forecasting;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

final class BiasCorrection {
  static final int WINDOW_DAYS = 56;
  static final int MIN_PAIRS = 20;
  // 0.75 halves the backtest bias of 0.5 (-3.5% to -1.7%) at the same 13.3% WAPE.
  static final double STRENGTH = 0.75;
  // TimesFM's p10-p90 caught 74% of backtest days; x1.2 around the median catches 81%.
  static final BigDecimal BAND_WIDENING = new BigDecimal("1.2");
  static final double MIN_FACTOR = 0.8;
  static final double MAX_FACTOR = 1.25;

  private BiasCorrection() {}

  record Factors(double week1, double week2, double later, int pairs) {
    static final Factors NONE = new Factors(1, 1, 1, 0);

    double forLead(long lead) {
      return lead <= 7 ? week1 : lead <= 14 ? week2 : later;
    }

    boolean isIdentity() {
      return week1 == 1 && week2 == 1 && later == 1;
    }
  }

  static Factors from(
      List<ForecastRun> priorRuns, Map<LocalDate, BigDecimal> actuals, LocalDate today) {
    double[] actual = new double[3];
    double[] predicted = new double[3];
    int[] n = new int[3];
    LocalDate windowStart = today.minusDays(WINDOW_DAYS);
    for (ForecastRun run : priorRuns) {
      if (run.series() == null || !run.historyTo().isBefore(today)) continue;
      for (ForecastDay day : run.series()) {
        LocalDate date = day.date();
        if (!date.isBefore(today.minusDays(1)) || !date.isAfter(windowStart)) continue;
        BigDecimal value = actuals.get(date);
        BigDecimal median =
            day.modelMedian() != null ? day.modelMedian() : day.quantiles().get("0.5");
        if (value == null || median == null || median.signum() <= 0) continue;
        int bucket = bucket(ChronoUnit.DAYS.between(run.historyTo(), date));
        actual[bucket] += value.doubleValue();
        predicted[bucket] += median.doubleValue();
        n[bucket]++;
      }
    }
    return new Factors(
        factor(actual[0], predicted[0], n[0]),
        factor(actual[1], predicted[1], n[1]),
        factor(actual[2], predicted[2], n[2]),
        n[0] + n[1] + n[2]);
  }

  static BigDecimal apply(BigDecimal value, double factor) {
    return value == null || factor == 1
        ? value
        : value
            .multiply(BigDecimal.valueOf(factor))
            .setScale(Math.max(2, value.scale()), RoundingMode.HALF_UP);
  }

  /** Moves a quantile bound away from the median by BAND_WIDENING, never below zero sales. */
  static BigDecimal widen(BigDecimal bound, BigDecimal median) {
    if (bound == null || median == null) return bound;
    BigDecimal widened = median.add(bound.subtract(median).multiply(BAND_WIDENING));
    return widened.signum() < 0 ? BigDecimal.ZERO.setScale(bound.scale()) : widened;
  }

  private static int bucket(long lead) {
    return lead <= 7 ? 0 : lead <= 14 ? 1 : 2;
  }

  private static double factor(double actual, double predicted, int n) {
    if (n < MIN_PAIRS || predicted <= 0) return 1;
    double k = 1 + STRENGTH * (actual / predicted - 1);
    return Math.round(Math.clamp(k, MIN_FACTOR, MAX_FACTOR) * 10_000) / 10_000.0;
  }
}
