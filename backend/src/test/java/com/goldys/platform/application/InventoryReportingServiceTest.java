package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.goldys.platform.auth.AccessDeniedException;
import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.ActualCogsQuery;
import com.goldys.platform.semantic.DailySalesMetric;
import com.goldys.platform.semantic.InvoiceLineMetricsQuery;
import com.goldys.platform.semantic.SalesMetricsQuery;
import com.goldys.platform.semantic.catalog.MetricId;
import com.goldys.platform.semantic.catalog.MetricPoint;
import com.goldys.platform.semantic.catalog.MetricProvenance;
import com.goldys.platform.semantic.catalog.MetricQuery;
import com.goldys.platform.semantic.catalog.MetricQueryService;
import com.goldys.platform.semantic.catalog.MetricSeries;
import com.goldys.platform.semantic.catalog.TimeGrain;
import com.goldys.platform.semantic.catalog.TimeSeriesResult;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class InventoryReportingServiceTest {

  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  private static final LocalDate FROM = LocalDate.of(2026, 9, 20);
  private static final LocalDate TO = LocalDate.of(2026, 9, 20);

  @Test
  void summaryRequiresReadPermission() {
    PermissionService permissions = mock(PermissionService.class);
    org.mockito.Mockito.doThrow(AccessDeniedException.forResource("inventory.cost"))
        .when(permissions)
        .require(any(), any(), any());

    InventoryReportingService service =
        new InventoryReportingService(
            mock(MetricQueryService.class),
            mock(InvoiceLineMetricsQuery.class),
            permissions,
            mock(ActualCogsQuery.class),
            mock(SalesMetricsQuery.class),
            mock(com.goldys.platform.semantic.ProductCategoryMetricsQuery.class));

    assertThatThrownBy(() -> service.summary(OWNER, FROM, TO))
        .isInstanceOf(AccessDeniedException.class);
  }

  @Test
  void summaryPreservesPurchasesButWithdrawsFoodCostPercent() {
    MetricQueryService metrics =
        metricService(
            MetricId.INVENTORY_PURCHASES, new BigDecimal("70.00"),
            MetricId.INVENTORY_WASTAGE, null,
            MetricId.SALES_GROSS, new BigDecimal("1000.00"));

    PermissionService permissions = mock(PermissionService.class);
    InventoryReportingService service =
        new InventoryReportingService(
            metrics,
            mock(InvoiceLineMetricsQuery.class),
            permissions,
            mock(ActualCogsQuery.class),
            mock(SalesMetricsQuery.class),
            mock(com.goldys.platform.semantic.ProductCategoryMetricsQuery.class));

    InventoryReportingService.InventorySummary summary = service.summary(OWNER, FROM, TO);

    assertThat(summary.purchases()).isEqualByComparingTo(new BigDecimal("70.00"));
    assertThat(summary.foodCostPercent()).isNull();
    assertThat(summary.notices()).anyMatch(n -> n.contains("not consumed cost"));
    verify(permissions).require(OWNER, new ResourceKey("inventory.cost"), PermissionAction.READ);
  }

  @Test
  void zeroSalesYieldsNullFoodCostPercent() {
    MetricQueryService metrics =
        metricService(
            MetricId.INVENTORY_PURCHASES, new BigDecimal("70.00"),
            MetricId.INVENTORY_WASTAGE, null,
            MetricId.SALES_GROSS, null);

    InventoryReportingService service =
        new InventoryReportingService(
            metrics,
            mock(InvoiceLineMetricsQuery.class),
            mock(PermissionService.class),
            mock(ActualCogsQuery.class),
            mock(SalesMetricsQuery.class),
            mock(com.goldys.platform.semantic.ProductCategoryMetricsQuery.class));

    InventoryReportingService.InventorySummary summary = service.summary(OWNER, FROM, TO);

    assertThat(summary.foodCostPercent()).isNull();
  }

  @Test
  void cogsPercentNeedsSevenDaysOfNetSales() {
    LocalDate monday = LocalDate.of(2026, 12, 7);
    var week =
        new ActualCogsQuery.Week(
            monday,
            monday.plusDays(6),
            new ActualCogsQuery.Stocktake(
                1, monday, new BigDecimal("1000"), new BigDecimal("100"), new BigDecimal("900")),
            new ActualCogsQuery.Stocktake(
                2,
                monday.plusDays(8),
                new BigDecimal("900"),
                new BigDecimal("100"),
                new BigDecimal("800")),
            new BigDecimal("500"),
            3,
            new BigDecimal("600"),
            ActualCogsQuery.Status.CLOSED,
            null,
            new BigDecimal("650"),
            new BigDecimal("-50"),
            new ActualCogsQuery.Side(
                new BigDecimal("100"),
                new BigDecimal("200"),
                new BigDecimal("100"),
                new BigDecimal("200")),
            new ActualCogsQuery.Side(
                new BigDecimal("900"),
                new BigDecimal("300"),
                new BigDecimal("800"),
                new BigDecimal("400")),
            new BigDecimal("70"),
            new BigDecimal("30"));
    List<DailySalesMetric> days =
        java.util.stream.IntStream.range(0, 7)
            .mapToObj(
                i ->
                    new DailySalesMetric(
                        monday.plusDays(i),
                        new BigDecimal("330"),
                        new BigDecimal("300"),
                        BigDecimal.ZERO,
                        "X",
                        false))
            .toList();

    List<com.goldys.platform.semantic.FoodBevSplit> split =
        java.util.stream.IntStream.range(0, 7)
            .mapToObj(
                i ->
                    new com.goldys.platform.semantic.FoodBevSplit(
                        monday.plusDays(i),
                        new BigDecimal("100"),
                        i == 3 ? null : new BigDecimal("200")))
            .toList();

    var full = InventoryReportingService.view(week, days, split);
    var partial = InventoryReportingService.view(week, days.subList(0, 6), split);

    assertThat(full.status()).isEqualTo(ActualCogsQuery.Status.CLOSED);
    assertThat(full.netSales()).isEqualByComparingTo("2100");
    assertThat(full.cogsPercent()).isEqualByComparingTo("28.57");
    assertThat(partial.netSales()).isNull();
    assertThat(partial.cogsPercent()).isNull();
    assertThat(partial.cogs()).isEqualByComparingTo("600");
    assertThat(full.food().netSales()).isEqualByComparingTo("700");
    assertThat(full.food().cogsPercent()).isEqualByComparingTo("28.57");
    assertThat(full.bev().cogs()).isEqualByComparingTo("400");
    assertThat(full.bev().cogsPercent()).as("a day without a Bev split").isNull();
  }

  @Test
  void cogsRejectsAnInvertedRange() {
    InventoryReportingService service =
        new InventoryReportingService(
            mock(MetricQueryService.class),
            mock(InvoiceLineMetricsQuery.class),
            mock(PermissionService.class),
            mock(ActualCogsQuery.class),
            mock(SalesMetricsQuery.class),
            mock(com.goldys.platform.semantic.ProductCategoryMetricsQuery.class));

    assertThatThrownBy(() -> service.actualCogs(OWNER, TO.plusDays(1), TO))
        .isInstanceOf(IllegalArgumentException.class);
  }

  private static MetricQueryService metricService(Object... idValues) {
    MetricQueryService metrics = mock(MetricQueryService.class);
    when(metrics.query(any()))
        .thenAnswer(
            inv -> {
              MetricQuery query = inv.getArgument(0);
              for (int i = 0; i < idValues.length; i += 2) {
                if (idValues[i] == query.metric()) {
                  return series(query, (BigDecimal) idValues[i + 1]);
                }
              }
              throw new AssertionError("unexpected metric " + query.metric());
            });
    return metrics;
  }

  private static TimeSeriesResult series(MetricQuery query, BigDecimal value) {
    MetricProvenance provenance =
        new MetricProvenance(
            query.metric(),
            "1",
            query.range(),
            TimeGrain.DAY,
            "resolved_inventory",
            Instant.EPOCH,
            List.of(),
            "1");
    return new TimeSeriesResult(
        query.metric(),
        List.of(new MetricSeries(null, List.of(new MetricPoint(query.range().from(), value)))),
        List.of(),
        provenance);
  }
}
