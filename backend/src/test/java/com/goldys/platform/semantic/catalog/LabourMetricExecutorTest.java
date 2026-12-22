package com.goldys.platform.semantic.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.goldys.platform.semantic.LabourMetric;
import com.goldys.platform.semantic.LabourMetricsQuery;
import com.goldys.platform.semantic.MissingDataStatus;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class LabourMetricExecutorTest {

  private static final LocalDate SEP_13 = LocalDate.of(2026, 9, 13);

  @Test
  void sumsLabourCostAcrossTheRange() {
    LabourMetricsQuery q = mock(LabourMetricsQuery.class);
    when(q.dailyLabour(SEP_13, SEP_13))
        .thenReturn(
            List.of(
                new LabourMetric(
                    SEP_13,
                    "KITCHEN",
                    new BigDecimal("10.00"),
                    new BigDecimal("9.00"),
                    new BigDecimal("200.00"),
                    new BigDecimal("1500.00"),
                    "agreed",
                    false)));

    LabourMetricExecutor executor = new LabourMetricExecutor(q, new MetricCatalog());
    MetricResult result =
        executor.evaluate(
            new MetricQuery(
                MetricId.LABOUR_COST,
                new TimeRange(SEP_13, SEP_13, Calendar.CALENDAR),
                TimeGrain.DAY,
                Set.of(),
                null));

    assertThat(((TimeSeriesResult) result).series().get(0).points().get(0).value())
        .isEqualByComparingTo("1500.00");
  }

  @Test
  void sumsActualHoursAcrossDepartmentsForADay() {
    LabourMetricsQuery q = mock(LabourMetricsQuery.class);
    when(q.dailyLabour(SEP_13, SEP_13))
        .thenReturn(
            List.of(
                new LabourMetric(
                    SEP_13,
                    "KITCHEN",
                    new BigDecimal("10.00"),
                    new BigDecimal("9.00"),
                    new BigDecimal("200.00"),
                    new BigDecimal("1500.00"),
                    "agreed",
                    false),
                new LabourMetric(
                    SEP_13,
                    "FLOOR",
                    new BigDecimal("12.00"),
                    new BigDecimal("11.00"),
                    new BigDecimal("240.00"),
                    new BigDecimal("1800.00"),
                    "agreed",
                    false)));

    LabourMetricExecutor executor = new LabourMetricExecutor(q, new MetricCatalog());
    MetricResult result =
        executor.evaluate(
            new MetricQuery(
                MetricId.LABOUR_ACTUAL_HOURS,
                new TimeRange(SEP_13, SEP_13, Calendar.CALENDAR),
                TimeGrain.DAY,
                Set.of(),
                null));

    assertThat(((TimeSeriesResult) result).series().get(0).points().get(0).value())
        .isEqualByComparingTo("20.00");
  }

  @Test
  void reportsKnownDayTotalAndCountsIncompleteShifts() {
    LabourMetricsQuery q = mock(LabourMetricsQuery.class);
    when(q.dailyLabour(SEP_13, SEP_13))
        .thenReturn(
            List.of(
                new LabourMetric(
                    SEP_13,
                    "FOH",
                    new BigDecimal("8.00"),
                    new BigDecimal("8.00"),
                    new BigDecimal("200.00"),
                    new BigDecimal("100.00"),
                    "agreed",
                    false),
                new LabourMetric(
                    SEP_13,
                    "BOH",
                    new BigDecimal("4.00"),
                    new BigDecimal("4.00"),
                    new BigDecimal("100.00"),
                    null,
                    "agreed",
                    false,
                    2,
                    0)));

    LabourMetricExecutor executor = new LabourMetricExecutor(q, new MetricCatalog());
    MetricResult result =
        executor.evaluate(
            new MetricQuery(
                MetricId.LABOUR_COST,
                new TimeRange(SEP_13, SEP_13, Calendar.CALENDAR),
                TimeGrain.DAY,
                Set.of(),
                null));

    TimeSeriesResult ts = (TimeSeriesResult) result;
    assertThat(ts.series().get(0).points().get(0).value()).isEqualByComparingTo("100.00");
    assertThat(ts.notices()).anySatisfy(note -> assertThat(note).contains("2 shift(s)"));
    assertThat(ts.provenance().missingPeriods()).isEmpty();
  }

  @Test
  void saysHowMuchWorkIsStillAwaitingApprovalOnWorkedFiguresOnly() {
    LabourMetricsQuery q = mock(LabourMetricsQuery.class);
    when(q.pendingLabour(SEP_13, SEP_13))
        .thenReturn(
            List.of(
                new com.goldys.platform.semantic.PendingLabour(
                    SEP_13, "BOH", 3, new BigDecimal("14.2500"), 1),
                new com.goldys.platform.semantic.PendingLabour(SEP_13, "FOH", 1, null, 1)));
    var executor = new LabourMetricExecutor(q, new MetricCatalog());
    var range = new TimeRange(SEP_13, SEP_13, Calendar.CALENDAR);

    for (MetricId metric : List.of(MetricId.LABOUR_COST, MetricId.LABOUR_ACTUAL_HOURS))
      assertThat(
              ((TimeSeriesResult)
                      executor.evaluate(
                          new MetricQuery(metric, range, TimeGrain.TOTAL, Set.of(), null)))
                  .notices())
          .contains("4 shift(s) awaiting approval in Tanda (14.3 h) are not included");
    assertThat(
            ((TimeSeriesResult)
                    executor.evaluate(
                        new MetricQuery(
                            MetricId.LABOUR_SCHEDULED_HOURS,
                            range,
                            TimeGrain.TOTAL,
                            Set.of(),
                            null)))
                .notices())
        .noneMatch(note -> note.contains("awaiting approval"));
  }

  @Test
  void dayWithNoKnownValueStaysUnresolved() {
    LabourMetricsQuery q = mock(LabourMetricsQuery.class);
    when(q.dailyLabour(SEP_13, SEP_13))
        .thenReturn(
            List.of(new LabourMetric(SEP_13, "BOH", null, null, null, null, "TANDA", false, 1, 0)));
    TimeSeriesResult ts =
        (TimeSeriesResult)
            new LabourMetricExecutor(q, new MetricCatalog())
                .evaluate(
                    new MetricQuery(
                        MetricId.LABOUR_COST,
                        new TimeRange(SEP_13, SEP_13, Calendar.CALENDAR),
                        TimeGrain.DAY,
                        Set.of(),
                        null));
    assertThat(ts.series().get(0).points().get(0).value()).isNull();
    assertThat(ts.series().get(0).points().get(0).status()).isEqualTo(MissingDataStatus.UNRESOLVED);
    assertThat(ts.provenance().missingPeriods()).containsExactly(SEP_13);
  }
}
