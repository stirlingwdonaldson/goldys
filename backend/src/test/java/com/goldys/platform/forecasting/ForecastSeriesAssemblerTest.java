package com.goldys.platform.forecasting;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.semantic.catalog.MetricPoint;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class ForecastSeriesAssemblerTest {

  @Test
  void axisInclusiveDates() {
    List<LocalDate> axis =
        ForecastSeriesAssembler.axis(LocalDate.of(2026, 10, 1), LocalDate.of(2026, 10, 3));

    assertThat(axis)
        .containsExactly(
            LocalDate.of(2026, 10, 1), LocalDate.of(2026, 10, 2), LocalDate.of(2026, 10, 3));
  }

  @Test
  void alignNullsMissingDays() {
    List<LocalDate> axis =
        List.of(LocalDate.of(2026, 10, 1), LocalDate.of(2026, 10, 2), LocalDate.of(2026, 10, 3));
    List<MetricPoint> points =
        List.of(
            new MetricPoint(LocalDate.of(2026, 10, 1), new BigDecimal("10.0")),
            new MetricPoint(LocalDate.of(2026, 10, 3), new BigDecimal("30.0")));

    List<BigDecimal> aligned = ForecastSeriesAssembler.align(axis, points);

    assertThat(aligned).containsExactly(new BigDecimal("10.0"), null, new BigDecimal("30.0"));
  }

  @Test
  void alignIgnoresOutOfAxisPoints() {
    List<LocalDate> axis = List.of(LocalDate.of(2026, 10, 1), LocalDate.of(2026, 10, 2));
    List<MetricPoint> points =
        List.of(
            new MetricPoint(LocalDate.of(2026, 9, 30), new BigDecimal("5.0")),
            new MetricPoint(LocalDate.of(2026, 10, 1), new BigDecimal("10.0")),
            new MetricPoint(LocalDate.of(2026, 10, 3), new BigDecimal("30.0")));

    List<BigDecimal> aligned = ForecastSeriesAssembler.align(axis, points);

    assertThat(aligned).containsExactly(new BigDecimal("10.0"), null);
  }
}
