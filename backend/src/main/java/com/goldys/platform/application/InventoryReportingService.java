package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.ActualCogsQuery;
import com.goldys.platform.semantic.DailySalesMetric;
import com.goldys.platform.semantic.FoodBevSplit;
import com.goldys.platform.semantic.InvoiceLineMetricsQuery;
import com.goldys.platform.semantic.ProductCategoryMetricsQuery;
import com.goldys.platform.semantic.SalesMetricsQuery;
import com.goldys.platform.semantic.SupplierCogs;
import com.goldys.platform.semantic.UomUnitCost;
import com.goldys.platform.semantic.catalog.Calendar;
import com.goldys.platform.semantic.catalog.MetricId;
import com.goldys.platform.semantic.catalog.MetricQueryService;
import com.goldys.platform.semantic.catalog.TimeRange;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Service;

@Service
public class InventoryReportingService {
  private static final ResourceKey RESOURCE = new ResourceKey("inventory.cost");

  private final MetricQueryService metrics;
  private final InvoiceLineMetricsQuery lineMetrics;
  private final PermissionService permissions;
  private final ActualCogsQuery actualCogs;
  private final SalesMetricsQuery sales;
  private final ProductCategoryMetricsQuery categories;

  public InventoryReportingService(
      MetricQueryService metrics,
      InvoiceLineMetricsQuery lineMetrics,
      PermissionService permissions,
      ActualCogsQuery actualCogs,
      SalesMetricsQuery sales,
      ProductCategoryMetricsQuery categories) {
    this.metrics = metrics;
    this.lineMetrics = lineMetrics;
    this.permissions = permissions;
    this.actualCogs = actualCogs;
    this.sales = sales;
    this.categories = categories;
  }

  public InventorySummary summary(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);

    PeriodMetricReader reader =
        new PeriodMetricReader(metrics, new TimeRange(from, to, Calendar.CALENDAR));
    BigDecimal purchases = reader.value(MetricId.INVENTORY_PURCHASES);
    BigDecimal wastage = reader.value(MetricId.INVENTORY_WASTAGE);
    List<String> notices = new java.util.ArrayList<>(reader.notices());
    notices.add(
        "Food cost % unavailable: invoice purchases are not consumed cost; valuation evidence is required");
    return new InventorySummary(
        from.toString(), to.toString(), purchases, wastage, null, List.copyOf(notices));
  }

  public record InventorySummary(
      String from,
      String to,
      BigDecimal purchases,
      BigDecimal wastage,
      BigDecimal foodCostPercent,
      List<String> notices) {}

  public LineBreakdown lineBreakdown(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return new LineBreakdown(
        from.toString(),
        to.toString(),
        lineMetrics.unitCostByUom(from, to),
        lineMetrics.cogsBySupplier(from, to));
  }

  public record LineBreakdown(
      String from, String to, List<UomUnitCost> unitCostByUom, List<SupplierCogs> cogsBySupplier) {}

  static final int MAX_COGS_RANGE_DAYS = 400;
  static final List<String> COGS_BASIS =
      List.of(
          "Actual COGS = opening stock + invoice purchases ex GST − closing stock, for Food (CTB GL 500) and Bev (GL 502). Whole-venue COGS is Food plus Bev.",
          "A Monday–Sunday week closes on the first full count of Goldy's Tavern - DTP taken one to three days after its Sunday; it opens on the previous week's closing stocktake. Partial counts, other outlets, counts under half the usual stock value, counts missing lines and counts that leave out 15% or more of the previous count's value are skipped. Until that count arrives the week waits; without one, COGS is missing, never estimated.",
          "Each invoice line takes its stock item's GL code in CTB, else its supplier's. Invoices coded to other accounts (linen, gas, repairs, energy and the like) and lines with no GL code are left out and shown beside the week.",
          "Stock values are the stocktake header totals CTB reports, split by Food and Bev in proportion to the counted lines' GL codes. Counted recipes (batched cocktails and syrups) are Bev.",
          "The weekly count covers bar stock and a few dry goods, not the kitchen. Food COGS is therefore close to food purchases and assumes kitchen stock held steady.",
          "COGS % is COGS over the week's net sales ex GST: Food and Bev over their own sales, whole venue over every department.",
          "CTB's Food P&L COGS is shown as a cross-check only: it uses purchases including GST.");

  public ActualCogs actualCogs(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    if (from == null
        || to == null
        || from.isAfter(to)
        || ChronoUnit.DAYS.between(from, to) > MAX_COGS_RANGE_DAYS)
      throw new IllegalArgumentException("Invalid date range");
    List<ActualCogsQuery.Week> weeks = actualCogs.weeks(from, to);
    if (weeks.isEmpty()) return new ActualCogs(from, to, List.of(), COGS_BASIS);
    LocalDate first = weeks.getFirst().weekStart(), last = weeks.getLast().weekEnd();
    List<DailySalesMetric> days = sales.dailySales(first, last);
    List<FoodBevSplit> split = categories.dailyFoodBev(first, last);
    return new ActualCogs(
        from, to, weeks.stream().map(week -> view(week, days, split)).toList(), COGS_BASIS);
  }

  static CogsWeek view(
      ActualCogsQuery.Week week, List<DailySalesMetric> days, List<FoodBevSplit> split) {
    List<DailySalesMetric> inWeek =
        days.stream()
            .filter(
                d ->
                    !d.tradingDate().isBefore(week.weekStart())
                        && !d.tradingDate().isAfter(week.weekEnd()))
            .toList();
    BigDecimal netSales =
        inWeek.size() == 7
                && inWeek.stream().map(DailySalesMetric::netSales).allMatch(Objects::nonNull)
            ? inWeek.stream()
                .map(DailySalesMetric::netSales)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
            : null;
    BigDecimal percent = percent(week.cogs(), netSales);
    List<FoodBevSplit> splitWeek =
        split.stream()
            .filter(d -> !d.date().isBefore(week.weekStart()) && !d.date().isAfter(week.weekEnd()))
            .toList();
    return new CogsWeek(
        week.weekStart(),
        week.weekEnd(),
        week.opening(),
        week.closing(),
        week.purchasesExGst(),
        week.invoices(),
        week.cogs(),
        netSales,
        percent,
        week.status(),
        week.missingReason(),
        week.ctbCogs(),
        week.ctbDifference(),
        side(week.food(), weekTotal(splitWeek, FoodBevSplit::food)),
        side(week.bev(), weekTotal(splitWeek, FoodBevSplit::bev)),
        week.otherGlPurchasesExGst(),
        week.unclassifiedPurchasesExGst());
  }

  private static BigDecimal weekTotal(
      List<FoodBevSplit> days, java.util.function.Function<FoodBevSplit, BigDecimal> value) {
    if (days.size() != 7 || days.stream().map(value).anyMatch(Objects::isNull)) return null;
    return days.stream().map(value).reduce(BigDecimal.ZERO, BigDecimal::add);
  }

  private static CogsSide side(ActualCogsQuery.Side side, BigDecimal netSales) {
    if (side == null) return null;
    return new CogsSide(
        side.openingStock(),
        side.purchasesExGst(),
        side.closingStock(),
        side.cogs(),
        netSales,
        percent(side.cogs(), netSales));
  }

  private static BigDecimal percent(BigDecimal cogs, BigDecimal netSales) {
    return cogs == null || netSales == null || netSales.signum() <= 0
        ? null
        : cogs.multiply(BigDecimal.valueOf(100)).divide(netSales, 2, RoundingMode.HALF_UP);
  }

  public record CogsSide(
      BigDecimal openingStock,
      BigDecimal purchasesExGst,
      BigDecimal closingStock,
      BigDecimal cogs,
      BigDecimal netSales,
      BigDecimal cogsPercent) {}

  public record CogsWeek(
      LocalDate weekStart,
      LocalDate weekEnd,
      ActualCogsQuery.Stocktake opening,
      ActualCogsQuery.Stocktake closing,
      BigDecimal purchasesExGst,
      int invoices,
      BigDecimal cogs,
      BigDecimal netSales,
      BigDecimal cogsPercent,
      ActualCogsQuery.Status status,
      String missingReason,
      BigDecimal ctbCogs,
      BigDecimal ctbDifference,
      CogsSide food,
      CogsSide bev,
      BigDecimal otherGlPurchasesExGst,
      BigDecimal unclassifiedPurchasesExGst) {}

  public record ActualCogs(
      LocalDate from, LocalDate to, List<CogsWeek> weeks, List<String> basis) {}
}
