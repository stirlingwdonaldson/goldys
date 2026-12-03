package com.goldys.platform.reporting;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.LabourMetricsQuery;
import com.goldys.platform.semantic.ProductMetricsQuery;
import com.goldys.platform.semantic.catalog.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

class CompareMetricPeriodAggregationTest {
  @ParameterizedTest
  @EnumSource(
      value = TimeGrain.class,
      names = {"DAY", "WEEK", "MONTH", "TOTAL"})
  void deltaMatchesPeriodLevelRatioWithUnequalDailyDenominators(TimeGrain grain) {
    var catalog = new MetricCatalog();
    var sales = mock(SalesMetricExecutor.class);
    var reservations = mock(ReservationMetricExecutor.class);
    when(sales.evaluate(any())).thenAnswer(inv -> operand(inv.getArgument(0), false));
    when(reservations.evaluate(any())).thenAnswer(inv -> operand(inv.getArgument(0), true));
    var derived =
        new DerivedMetricExecutor(
            reservations,
            sales,
            mock(LabourMetricExecutor.class),
            mock(InventoryMetricExecutor.class),
            mock(ProductMetricExecutor.class),
            mock(FoodBevMetricExecutor.class),
            mock(LabourMetricsQuery.class),
            mock(ProductMetricsQuery.class),
            catalog);
    var tool =
        new CompareMetricPeriodsTool(
            derived::evaluate, new WidgetRenderer(catalog), new ComparisonService(), catalog);
    var result =
        tool.execute(
            new CompareMetricPeriodsInput(
                MetricId.SALES_AVERAGE_SPEND_PER_COVER,
                LocalDate.of(2026, 1, 8),
                LocalDate.of(2026, 1, 14),
                Comparison.PREVIOUS_WEEK,
                grain),
            new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER")));
    // Current: (100 + 900)/(10 + 90) = 10. Reference: (100 + 100)/(1 + 99) = 2.
    // Summing daily ratios instead would compare 20 with 101.0101.
    assertThat(result.notices()).contains("vs PREVIOUS_WEEK: 400.0%");
    assertThat(result.provenance()).hasSize(4);
  }

  private static TimeSeriesResult operand(MetricQuery query, boolean denominator) {
    boolean current = query.range().from().getDayOfMonth() == 8;
    var points =
        query
            .range()
            .from()
            .datesUntil(query.range().to().plusDays(1))
            .map(
                date -> {
                  long offset = date.toEpochDay() - query.range().from().toEpochDay();
                  int value =
                      offset > 1
                          ? 0
                          : denominator
                              ? (current ? (offset == 0 ? 10 : 90) : (offset == 0 ? 1 : 99))
                              : (current && offset == 1 ? 900 : 100);
                  return new MetricPoint(date, BigDecimal.valueOf(value));
                })
            .toList();
    return new TimeSeriesResult(
        query.metric(),
        List.of(new MetricSeries(null, points)),
        List.of(),
        new MetricProvenance(
            query.metric(), "1", query.range(), query.grain(), "test", null, List.of(), "1"));
  }
}
