package com.goldys.platform.semantic.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.goldys.platform.semantic.InventoryMetric;
import com.goldys.platform.semantic.InventoryMetricsQuery;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;

class InventoryMetricExecutorTest {

  @Test
  void sumsPurchases() {
    InventoryMetricsQuery q = mock(InventoryMetricsQuery.class);
    LocalDate d = LocalDate.of(2026, 9, 13);
    when(q.dailyInventory(d, d))
        .thenReturn(
            List.of(
                new InventoryMetric(
                    d,
                    new BigDecimal("800.00"),
                    new BigDecimal("10.00"),
                    new BigDecimal("5000.00"),
                    "agreed",
                    false)));

    InventoryMetricExecutor executor = new InventoryMetricExecutor(q, new MetricCatalog());
    MetricResult result =
        executor.evaluate(
            new MetricQuery(
                MetricId.INVENTORY_PURCHASES,
                new TimeRange(d, d, Calendar.CALENDAR),
                TimeGrain.DAY,
                Set.of(),
                null));

    assertThat(((TimeSeriesResult) result).series().get(0).points().get(0).value())
        .isEqualByComparingTo("800.00");
  }

  @Test
  void daysWithoutInvoicesAreCompleteOnlyThroughTheLastCleanPull() {
    InventoryMetricsQuery q = mock(InventoryMetricsQuery.class);
    LocalDate from = LocalDate.of(2026, 12, 1), to = LocalDate.of(2026, 12, 5);
    when(q.dailyInventory(from, to))
        .thenReturn(
            List.of(
                new InventoryMetric(
                    LocalDate.of(2026, 12, 2),
                    new BigDecimal("120.00"),
                    null,
                    null,
                    "single",
                    false)));
    when(q.purchasesRecordedThrough()).thenReturn(Optional.of(LocalDate.of(2026, 12, 3)));

    MetricResult result =
        new InventoryMetricExecutor(q, new MetricCatalog())
            .evaluate(
                new MetricQuery(
                    MetricId.INVENTORY_PURCHASES,
                    new TimeRange(from, to, Calendar.CALENDAR),
                    TimeGrain.TOTAL,
                    Set.of(),
                    null));

    assertThat(((TimeSeriesResult) result).series().get(0).points().get(0).value())
        .isEqualByComparingTo("120.00");
    // 1–3 Dec were pulled cleanly; 4–5 Dec are not known yet and stay missing.
    assertThat(result.provenance().coverage().absentDates())
        .containsExactly(LocalDate.of(2026, 12, 4), LocalDate.of(2026, 12, 5));
    assertThat(result.provenance().coverage().observedDates()).hasSize(3);
  }

  @Test
  void withoutACleanPullEveryUninvoicedDayStaysMissing() {
    InventoryMetricsQuery q = mock(InventoryMetricsQuery.class);
    LocalDate d = LocalDate.of(2026, 12, 1);
    when(q.dailyInventory(d, d)).thenReturn(List.of());
    when(q.purchasesRecordedThrough()).thenReturn(Optional.empty());

    MetricResult result =
        new InventoryMetricExecutor(q, new MetricCatalog())
            .evaluate(
                new MetricQuery(
                    MetricId.INVENTORY_PURCHASES,
                    new TimeRange(d, d, Calendar.CALENDAR),
                    TimeGrain.DAY,
                    Set.of(),
                    null));

    assertThat(((TimeSeriesResult) result).series().get(0).points().get(0).value()).isNull();
    assertThat(result.notices()).singleElement().asString().startsWith("Incomplete subtotal");
  }
}
