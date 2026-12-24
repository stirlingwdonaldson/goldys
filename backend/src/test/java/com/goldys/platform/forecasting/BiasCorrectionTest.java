package com.goldys.platform.forecasting;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class BiasCorrectionTest {
  private static final LocalDate TODAY = LocalDate.of(2026, 12, 14);

  @Test
  void movesThreeQuartersTowardRecentActualsPerLeadBucket() {
    Map<LocalDate, BigDecimal> actuals = new HashMap<>();
    List<ForecastOutcome> runs = new ArrayList<>();
    for (int i = 2; i <= 31; i++) {
      LocalDate historyTo = TODAY.minusDays(i + 21);
      runs.add(run(historyTo, 21, new BigDecimal("1000"), null));
    }
    for (int i = 1; i <= 80; i++) actuals.put(TODAY.minusDays(i), new BigDecimal("1200"));

    BiasCorrection.Factors f = BiasCorrection.from(runs, actuals, TODAY);

    assertThat(f.week1()).isEqualTo(1.15);
    assertThat(f.week2()).isEqualTo(1.15);
    assertThat(f.later()).isEqualTo(1.15);
    assertThat(f.forLead(3)).isEqualTo(f.week1());
  }

  @Test
  void usesUncorrectedMedianSoCorrectionsDoNotCompound() {
    Map<LocalDate, BigDecimal> actuals = new HashMap<>();
    List<ForecastOutcome> runs = new ArrayList<>();
    for (int i = 2; i <= 31; i++) {
      runs.add(run(TODAY.minusDays(i + 7), 7, new BigDecimal("1100"), new BigDecimal("1000")));
    }
    for (int i = 1; i <= 60; i++) actuals.put(TODAY.minusDays(i), new BigDecimal("1200"));

    assertThat(BiasCorrection.from(runs, actuals, TODAY).week1()).isEqualTo(1.15);
  }

  @Test
  void widenMovesBoundsAwayFromMedianButNotBelowZero() {
    BigDecimal median = new BigDecimal("1000.00");
    assertThat(BiasCorrection.widen(new BigDecimal("800.00"), median)).isEqualByComparingTo("760");
    assertThat(BiasCorrection.widen(new BigDecimal("1300.00"), median))
        .isEqualByComparingTo("1360");
    assertThat(BiasCorrection.widen(new BigDecimal("50.00"), median)).isEqualByComparingTo("0");
    assertThat(BiasCorrection.widen(null, median)).isNull();
  }

  @Test
  void tooFewPairsOrMissingActualsLeaveForecastUnchanged() {
    List<ForecastOutcome> runs = List.of(run(TODAY.minusDays(10), 7, new BigDecimal("1000"), null));
    Map<LocalDate, BigDecimal> actuals = new HashMap<>();
    for (int i = 1; i <= 10; i++) actuals.put(TODAY.minusDays(i), new BigDecimal("5000"));

    assertThat(BiasCorrection.from(runs, actuals, TODAY).isIdentity()).isTrue();
    assertThat(BiasCorrection.from(runs, Map.of(), TODAY).isIdentity()).isTrue();
  }

  @Test
  void waitsForThreeWeeksOfDistinctDaysEvenWhenManyRunsCoverThem() {
    List<ForecastOutcome> runs = new ArrayList<>();
    for (int i = 2; i <= 16; i++)
      runs.add(run(TODAY.minusDays(i), 7, new BigDecimal("1000"), null));
    Map<LocalDate, BigDecimal> actuals = new HashMap<>();
    for (int i = 1; i <= 60; i++) actuals.put(TODAY.minusDays(i), new BigDecimal("1200"));

    assertThat(BiasCorrection.from(runs, actuals, TODAY).isIdentity()).isTrue();
  }

  @Test
  void factorIsClampedAndApplyKeepsNulls() {
    List<ForecastOutcome> runs = new ArrayList<>();
    for (int i = 2; i <= 31; i++) runs.add(run(TODAY.minusDays(i + 7), 7, BigDecimal.TEN, null));
    Map<LocalDate, BigDecimal> actuals = new HashMap<>();
    for (int i = 1; i <= 60; i++) actuals.put(TODAY.minusDays(i), new BigDecimal("1000"));

    assertThat(BiasCorrection.from(runs, actuals, TODAY).week1())
        .isEqualTo(BiasCorrection.MAX_FACTOR);
    assertThat(BiasCorrection.apply(null, 1.1)).isNull();
    assertThat(BiasCorrection.apply(new BigDecimal("100.00"), 1.1)).isEqualByComparingTo("110.00");
  }

  private static ForecastOutcome run(
      LocalDate historyTo, int horizon, BigDecimal shown, BigDecimal model) {
    List<ForecastDay> days = new ArrayList<>();
    for (int d = 1; d <= horizon; d++) {
      days.add(
          new ForecastDay(
              historyTo.plusDays(d),
              Map.of("0.5", shown),
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              model,
              null));
    }
    return new ForecastOutcome(historyTo, "model", days);
  }
}
