package com.goldys.platform.reporting;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.catalog.Calendar;
import com.goldys.platform.semantic.catalog.Comparison;
import com.goldys.platform.semantic.catalog.ComparisonService;
import com.goldys.platform.semantic.catalog.MetricCatalog;
import com.goldys.platform.semantic.catalog.MetricId;
import com.goldys.platform.semantic.catalog.MetricPoint;
import com.goldys.platform.semantic.catalog.MetricProvenance;
import com.goldys.platform.semantic.catalog.MetricQuery;
import com.goldys.platform.semantic.catalog.MetricQueryService;
import com.goldys.platform.semantic.catalog.MetricSeries;
import com.goldys.platform.semantic.catalog.TimeGrain;
import com.goldys.platform.semantic.catalog.TimeRange;
import com.goldys.platform.semantic.catalog.TimeSeriesResult;
import com.goldys.platform.widget.BarChartWidgetSpec;
import com.goldys.platform.widget.Point;
import com.goldys.platform.widget.TimeSeriesWidgetSpec;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class CompareMetricPeriodsToolTest {

  private static final LocalDate JAN_1 = LocalDate.of(2026, 1, 1);
  private static final LocalDate JAN_7 = LocalDate.of(2026, 1, 7);
  private static final LocalDate JAN_8 = LocalDate.of(2026, 1, 8);
  private static final LocalDate JAN_14 = LocalDate.of(2026, 1, 14);
  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  private static final MetricCatalog CATALOG = new MetricCatalog();
  private static final WidgetRenderer RENDERER = new WidgetRenderer(CATALOG);
  private static final ComparisonService COMPARISONS = new ComparisonService();

  private static CompareMetricPeriodsTool tool(MetricQueryService metrics) {
    return new CompareMetricPeriodsTool(metrics, RENDERER, COMPARISONS, CATALOG);
  }

  private static CompareMetricPeriodsInput input(Comparison comparison) {
    return new CompareMetricPeriodsInput(
        MetricId.SALES_GROSS, JAN_8, JAN_14, comparison, TimeGrain.DAY);
  }

  @Test
  void oversizedReferenceIsRejectedBeforeAnyCurrentRead() {
    MetricQueryService metrics = mock(MetricQueryService.class);
    LocalDate from = LocalDate.of(2016, 1, 1);
    var in =
        new CompareMetricPeriodsInput(
            MetricId.SALES_GROSS,
            from,
            from.plusDays(3660),
            Comparison.ROLLING_12_WEEKS,
            TimeGrain.DAY);
    assertThatThrownBy(() -> tool(metrics).execute(in, OWNER))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("3661");
    verifyNoInteractions(metrics);
  }

  @Test
  void compareRendersTwoSeriesAndDelta() {
    MetricQueryService metrics = mock(MetricQueryService.class);
    when(metrics.query(any()))
        .thenReturn(tsResult(MetricId.SALES_GROSS, JAN_8, JAN_14, point(JAN_8, "1100.00")))
        .thenReturn(tsResult(MetricId.SALES_GROSS, JAN_1, JAN_7, point(JAN_1, "1000.00")))
        .thenReturn(tsResult(MetricId.SALES_GROSS, JAN_8, JAN_14, point(JAN_8, "1100.00")))
        .thenReturn(tsResult(MetricId.SALES_GROSS, JAN_1, JAN_7, point(JAN_1, "1000.00")));

    ToolResult result = tool(metrics).execute(input(Comparison.PREVIOUS_WEEK), OWNER);

    assertThat(result.provenance()).hasSize(4);
    assertThat(result.provenance().get(0).range().from()).isEqualTo(JAN_8);
    assertThat(result.provenance().get(0).range().to()).isEqualTo(JAN_14);
    assertThat(result.provenance().get(1).range().from()).isEqualTo(JAN_1);
    assertThat(result.provenance().get(1).range().to()).isEqualTo(JAN_7);
    assertThat(result.relatedMetrics()).isEmpty();
    assertThat(result.notices()).anyMatch(n -> n.contains("vs"));
    assertThat(result.notices()).anyMatch(n -> n.contains("10.0%"));
    assertThat(result.widget()).isInstanceOf(TimeSeriesWidgetSpec.class);
    assertThat(((TimeSeriesWidgetSpec) result.widget()).series()).hasSize(2);
    assertThat(((TimeSeriesWidgetSpec) result.widget()).series())
        .extracting(s -> s.label())
        .anyMatch(label -> label.startsWith("Current · "))
        .anyMatch(label -> label.startsWith("Reference · "));
  }

  @Test
  void alignsMondayToFridayWithDistinctSeriesAndMissingDayGaps() {
    var monday = LocalDate.of(2026, 11, 9);
    var friday = monday.plusDays(4);
    MetricQueryService metrics = mock(MetricQueryService.class);
    when(metrics.query(any()))
        .thenReturn(
            tsResult(
                MetricId.SALES_GROSS,
                monday,
                friday,
                point(monday, "1100"),
                point(monday.plusDays(2), "0"),
                point(friday, "1500")))
        .thenReturn(
            tsResult(
                MetricId.SALES_GROSS,
                monday.minusWeeks(1),
                friday.minusWeeks(1),
                point(monday.minusWeeks(1), "1000"),
                point(friday.minusWeeks(1), "1200")))
        .thenReturn(
            tsResult(
                MetricId.SALES_GROSS,
                monday,
                friday,
                point(monday, "1100"),
                point(monday.plusDays(2), "0"),
                point(friday, "1500")))
        .thenReturn(
            tsResult(
                MetricId.SALES_GROSS,
                monday.minusWeeks(1),
                friday.minusWeeks(1),
                point(monday.minusWeeks(1), "1000"),
                point(friday.minusWeeks(1), "1200")));
    var result =
        tool(metrics)
            .execute(
                new CompareMetricPeriodsInput(
                    MetricId.SALES_GROSS, monday, friday, Comparison.PREVIOUS_WEEK, TimeGrain.DAY),
                OWNER);
    var chart = (TimeSeriesWidgetSpec) result.widget();
    assertThat(chart.yFormat()).isEqualTo("currency");
    assertThat(chart.series()).extracting(s -> s.key()).doesNotHaveDuplicates();
    assertThat(chart.series())
        .extracting(s -> s.label())
        .containsExactly(
            "Current · 9 Nov 2026 – 13 Nov 2026", "Reference · 2 Nov 2026 – 6 Nov 2026");
    assertThat(chart.series().getFirst().points())
        .extracting(Point::x)
        .containsExactly("Mon", "Tue", "Wed", "Thu", "Fri");
    assertThat(chart.series().getFirst().points())
        .extracting(Point::y)
        .containsExactly(
            new BigDecimal("1100"), null, BigDecimal.ZERO, null, new BigDecimal("1500"));
    assertThat(chart.series().get(1).points())
        .extracting(Point::y)
        .containsExactly(new BigDecimal("1000"), null, null, null, new BigDecimal("1200"));
    assertThat(result.provenance().getFirst().range().from()).isEqualTo(monday);
  }

  @Test
  void longerRangesRetainDateAxisRatherThanCollapsingRepeatedWeekdays() {
    MetricQueryService metrics = mock(MetricQueryService.class);
    when(metrics.query(any()))
        .thenReturn(tsResult(MetricId.SALES_GROSS, JAN_8, JAN_14.plusDays(1), point(JAN_8, "10")))
        .thenReturn(tsResult(MetricId.SALES_GROSS, JAN_1, JAN_7.plusDays(1), point(JAN_1, "20")))
        .thenReturn(tsResult(MetricId.SALES_GROSS, JAN_8, JAN_14.plusDays(1), point(JAN_8, "10")))
        .thenReturn(tsResult(MetricId.SALES_GROSS, JAN_1, JAN_7.plusDays(1), point(JAN_1, "20")));
    var result =
        tool(metrics)
            .execute(
                new CompareMetricPeriodsInput(
                    MetricId.SALES_GROSS,
                    JAN_8,
                    JAN_14.plusDays(1),
                    Comparison.PREVIOUS_WEEK,
                    TimeGrain.DAY),
                OWNER);
    assertThat(result.widget()).isInstanceOf(BarChartWidgetSpec.class);
    assertThat(((BarChartWidgetSpec) result.widget()).series().getFirst().points().getFirst().x())
        .isEqualTo(JAN_8.toString());
  }

  @Test
  void preservesQualificationsFromBothPeriods() {
    MetricQueryService metrics = mock(MetricQueryService.class);
    TimeSeriesResult current = tsResult(MetricId.SALES_GROSS, JAN_8, JAN_14, point(JAN_8, "1100"));
    TimeSeriesResult reference = tsResult(MetricId.SALES_GROSS, JAN_1, JAN_7, point(JAN_1, "1000"));
    when(metrics.query(any()))
        .thenReturn(
            new TimeSeriesResult(
                current.metric(),
                current.series(),
                List.of("Current period coverage unverified"),
                current.provenance()))
        .thenReturn(
            new TimeSeriesResult(
                reference.metric(),
                reference.series(),
                List.of("Reference period has missing observations"),
                reference.provenance()))
        .thenReturn(
            new TimeSeriesResult(
                current.metric(),
                current.series(),
                List.of("Current period coverage unverified"),
                current.provenance()))
        .thenReturn(
            new TimeSeriesResult(
                reference.metric(),
                reference.series(),
                List.of("Reference period has missing observations"),
                reference.provenance()));

    ToolResult result = tool(metrics).execute(input(Comparison.PREVIOUS_WEEK), OWNER);

    assertThat(result.notices())
        .contains(
            "sales.gross (2026-01-08 to 2026-01-14): Current period coverage unverified",
            "sales.gross (2026-01-01 to 2026-01-07): Reference period has missing observations",
            "vs PREVIOUS_WEEK: 10.0%");
  }

  @Test
  void omitsDeltaWhenReferenceIsZero() {
    MetricQueryService metrics = mock(MetricQueryService.class);
    when(metrics.query(any()))
        .thenReturn(tsResult(MetricId.SALES_GROSS, JAN_8, JAN_14, point(JAN_8, "1100.00")))
        .thenReturn(tsResult(MetricId.SALES_GROSS, JAN_1, JAN_7, point(JAN_1, "0.00")))
        .thenReturn(tsResult(MetricId.SALES_GROSS, JAN_8, JAN_14, point(JAN_8, "1100.00")))
        .thenReturn(tsResult(MetricId.SALES_GROSS, JAN_1, JAN_7, point(JAN_1, "0.00")));

    ToolResult result = tool(metrics).execute(input(Comparison.PREVIOUS_WEEK), OWNER);

    assertThat(result.notices()).anyMatch(n -> n.contains("vs"));
    assertThat(result.notices()).noneMatch(n -> n.contains("%"));
  }

  @Test
  void omitsDeltaWhenCurrentHasNoResolvedData() {
    MetricQueryService metrics = mock(MetricQueryService.class);
    when(metrics.query(any()))
        .thenReturn(tsResult(MetricId.SALES_GROSS, JAN_8, JAN_14, point(JAN_8, null)))
        .thenReturn(tsResult(MetricId.SALES_GROSS, JAN_1, JAN_7, point(JAN_1, "1000.00")))
        .thenReturn(tsResult(MetricId.SALES_GROSS, JAN_8, JAN_14, point(JAN_8, null)))
        .thenReturn(tsResult(MetricId.SALES_GROSS, JAN_1, JAN_7, point(JAN_1, "1000.00")));

    ToolResult result = tool(metrics).execute(input(Comparison.PREVIOUS_WEEK), OWNER);

    assertThat(result.notices()).anyMatch(n -> n.contains("vs"));
    assertThat(result.notices()).noneMatch(n -> n.contains("%"));
  }

  @Test
  void deltaUsesSemanticPeriodTotalsRatherThanAddingDailyRatios() {
    MetricQueryService metrics = mock(MetricQueryService.class);
    when(metrics.query(any()))
        .thenAnswer(
            inv -> {
              MetricQuery q = inv.getArgument(0);
              boolean current = q.range().from().equals(JAN_8);
              if (q.grain() == TimeGrain.TOTAL) {
                return tsResult(
                    q.metric(),
                    q.range().from(),
                    q.range().to(),
                    point(q.range().from(), current ? "20" : "10"));
              }
              return tsResult(
                  q.metric(),
                  q.range().from(),
                  q.range().to(),
                  point(q.range().from(), "90"),
                  point(q.range().from().plusDays(1), null),
                  point(q.range().from().plusDays(2), "10"));
            });
    var result =
        tool(metrics)
            .execute(
                new CompareMetricPeriodsInput(
                    MetricId.SALES_AVERAGE_SPEND_PER_COVER,
                    JAN_8,
                    JAN_14,
                    Comparison.PREVIOUS_WEEK,
                    TimeGrain.DAY),
                OWNER);
    assertThat(result.notices()).contains("vs PREVIOUS_WEEK: 100.0%");
    assertThat(((TimeSeriesWidgetSpec) result.widget()).series()).hasSize(2);
  }

  @Test
  void dayOnlyStockComparisonKeepsChartsWithoutInventingPeriodTotals() {
    var executor = mock(com.goldys.platform.semantic.catalog.MetricExecutor.class);
    when(executor.ids()).thenReturn(java.util.Set.of(MetricId.INVENTORY_STOCK_ON_HAND));
    when(executor.evaluate(any()))
        .thenAnswer(
            inv -> {
              MetricQuery q = inv.getArgument(0);
              assertThat(q.grain()).isEqualTo(TimeGrain.DAY);
              return tsResult(
                  q.metric(), q.range().from(), q.range().to(), point(q.range().from(), "12"));
            });
    var trust = mock(com.goldys.platform.semantic.TrustQuery.class);
    when(trust.trustFor(any(), any()))
        .thenReturn(mock(com.goldys.platform.semantic.TrustSummary.class));
    var metrics =
        new com.goldys.platform.semantic.catalog.MetricQueryServiceImpl(
            CATALOG,
            List.of(executor),
            trust,
            java.time.Clock.fixed(
                java.time.Instant.parse("9999-01-01T00:00:00Z"), java.time.ZoneOffset.UTC));
    var result =
        tool(metrics)
            .execute(
                new CompareMetricPeriodsInput(
                    MetricId.INVENTORY_STOCK_ON_HAND,
                    JAN_8,
                    JAN_14,
                    Comparison.PREVIOUS_WEEK,
                    TimeGrain.DAY),
                OWNER);
    assertThat(result.notices()).anyMatch(n -> n.contains("summary and delta unavailable"));
    assertThat(result.provenance()).hasSize(2);
    assertThat(((TimeSeriesWidgetSpec) result.widget()).series()).hasSize(2);
    org.mockito.Mockito.verify(executor, org.mockito.Mockito.times(2)).evaluate(any());
  }

  @Test
  void rejectsBudgetAndForecastWithoutQuerying() {
    MetricQueryService metrics = mock(MetricQueryService.class);
    CompareMetricPeriodsTool tool = tool(metrics);

    assertThatThrownBy(() -> tool.execute(input(Comparison.BUDGET), OWNER))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("no data source yet");
    assertThatThrownBy(() -> tool.execute(input(Comparison.FORECAST), OWNER))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("no data source yet");

    verifyNoInteractions(metrics);
  }

  @Test
  void validatesInput() {
    assertThatThrownBy(
            () ->
                new CompareMetricPeriodsInput(
                    MetricId.SALES_GROSS, JAN_14, JAN_8, Comparison.PREVIOUS_WEEK, TimeGrain.DAY))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("endDate");
    assertThatThrownBy(
            () ->
                new CompareMetricPeriodsInput(
                    null, JAN_8, JAN_14, Comparison.PREVIOUS_WEEK, TimeGrain.DAY))
        .isInstanceOf(NullPointerException.class);
    assertThatThrownBy(
            () ->
                new CompareMetricPeriodsInput(
                    MetricId.SALES_GROSS, JAN_8, JAN_14, null, TimeGrain.DAY))
        .isInstanceOf(NullPointerException.class);
    assertThatThrownBy(
            () ->
                new CompareMetricPeriodsInput(
                    MetricId.SALES_GROSS, JAN_8, JAN_14, Comparison.PREVIOUS_WEEK, null))
        .isInstanceOf(NullPointerException.class);
  }

  @Test
  void toMetricQueriesIncludesBothExecutedRanges() {
    CompareMetricPeriodsTool tool = tool(mock(MetricQueryService.class));

    List<MetricQuery> queries = tool.toMetricQueries(input(Comparison.PREVIOUS_WEEK));

    assertThat(queries).hasSize(4);
    assertThat(queries.subList(2, 4))
        .allMatch(q -> q.grain() == TimeGrain.TOTAL && q.comparison() == null);
    assertThat(queries.get(1).range()).isEqualTo(new TimeRange(JAN_1, JAN_7, Calendar.CALENDAR));
    assertThat(queries.get(1).comparison()).isNull();
    MetricQuery q = queries.get(0);
    assertThat(q.metric()).isEqualTo(MetricId.SALES_GROSS);
    assertThat(q.range().from()).isEqualTo(JAN_8);
    assertThat(q.range().to()).isEqualTo(JAN_14);
    assertThat(q.grain()).isEqualTo(TimeGrain.DAY);
    assertThat(q.comparison()).isEqualTo(Comparison.PREVIOUS_WEEK);
  }

  @Test
  void rejectsWrongInputType() {
    CompareMetricPeriodsTool tool = tool(mock(MetricQueryService.class));

    assertThatThrownBy(() -> tool.execute(new OtherInput(), OWNER))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("CompareMetricPeriodsInput");
    assertThatThrownBy(() -> tool.toMetricQueries(new OtherInput()))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("CompareMetricPeriodsInput");
  }

  @Test
  void exposesStableIdentity() {
    CompareMetricPeriodsTool tool = tool(mock(MetricQueryService.class));

    assertThat(tool.id()).isEqualTo(ToolId.COMPARE_METRIC_PERIODS);
    assertThat(tool.name()).isEqualTo("compare_metric_periods");
    assertThat(tool.inputType()).isEqualTo(CompareMetricPeriodsInput.class);
    assertThat(tool.resource()).isEqualTo(new ResourceKey("conversational.chat"));
  }

  private static TimeSeriesResult tsResult(
      MetricId id, LocalDate from, LocalDate to, MetricPoint... points) {
    MetricProvenance provenance =
        new MetricProvenance(
            id,
            "1",
            new TimeRange(from, to, Calendar.CALENDAR),
            TimeGrain.DAY,
            "test",
            Instant.EPOCH,
            List.of(),
            "1");
    return new TimeSeriesResult(
        id, List.of(new MetricSeries(null, List.of(points))), List.of(), provenance);
  }

  private static MetricPoint point(LocalDate date, String value) {
    return new MetricPoint(date, value == null ? null : new BigDecimal(value));
  }

  private record OtherInput() implements ToolInput {}
}
