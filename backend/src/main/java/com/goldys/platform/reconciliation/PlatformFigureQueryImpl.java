package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.DailySalesMetric;
import com.goldys.platform.semantic.InventoryMetric;
import com.goldys.platform.semantic.InventoryMetricsQuery;
import com.goldys.platform.semantic.PlatformFigureComparison;
import com.goldys.platform.semantic.PlatformFigureComparison.Status;
import com.goldys.platform.semantic.PlatformFigureQuery;
import com.goldys.platform.semantic.SalesMetricsQuery;
import com.goldys.platform.semantic.WeeklyInventoryQuery;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PlatformFigureQueryImpl implements PlatformFigureQuery {
  static final BigDecimal MONEY_TOLERANCE = new BigDecimal("0.05");

  private record Counterpart(String ourMetric, Function<DailySalesMetric, BigDecimal> read) {}

  private static final Map<String, Counterpart> LIGHTSPEED_DAILY =
      Map.of(
          "gross-sales", new Counterpart("daily-sales.gross", DailySalesMetric::grossSales),
          "net-sales", new Counterpart("daily-sales.net", DailySalesMetric::netSales),
          "sales-tax", new Counterpart("daily-sales.gst", DailySalesMetric::gst));

  private static final java.util.Set<String> PLATFORM_ONLY =
      java.util.Set.of(
          "CTB_PORTAL|live-food-cost|food-cost-ratio",
          "CTB_PORTAL|live-food-cost|food-cost-ratio-ex-promos",
          "CTB_PORTAL|live-food-cost|food-cost-ratio-after-wastage",
          "CTB_PORTAL|live-food-cost|wastage-food-cost-effect",
          "CTB_PORTAL|live-food-cost|kitchen-revenue",
          "CTB_PORTAL|live-food-cost|kitchen-revenue-ex-promos",
          "CTB_PORTAL|live-food-cost|promos",
          "CTB_PORTAL|food-pl|cogs",
          "CTB_PORTAL|food-pl|cogs-ratio");

  private final JdbcTemplate jdbc;
  private final SalesMetricsQuery sales;
  private final InventoryMetricsQuery inventory;
  private final WeeklyInventoryQuery stock;

  public PlatformFigureQueryImpl(
      JdbcTemplate jdbc,
      SalesMetricsQuery sales,
      InventoryMetricsQuery inventory,
      WeeklyInventoryQuery stock) {
    this.jdbc = jdbc;
    this.sales = sales;
    this.inventory = inventory;
    this.stock = stock;
  }

  private record Row(
      String source,
      String report,
      String metric,
      String scope,
      String kind,
      LocalDate start,
      LocalDate end,
      String unit,
      String taxBasis,
      BigDecimal value,
      java.time.Instant capturedAt) {}

  @Override
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ, timeout = 30)
  public List<PlatformFigureComparison> compare(LocalDate from, LocalDate to) {
    List<Row> rows =
        jdbc.query(
            """
            select source_system, report, metric, scope, period_kind, period_start, period_end,
                   unit, tax_basis, value, captured_at
              from canonical_platform_figure
             where superseded_at is null and valid_to is null and period_end between ? and ?
             order by period_end, source_system, report, metric, scope
            """,
            (rs, i) ->
                new Row(
                    rs.getString(1),
                    rs.getString(2),
                    rs.getString(3),
                    rs.getString(4),
                    rs.getString(5),
                    rs.getObject(6, LocalDate.class),
                    rs.getObject(7, LocalDate.class),
                    rs.getString(8),
                    rs.getString(9),
                    rs.getBigDecimal(10),
                    rs.getObject(11, Timestamp.class).toInstant()),
            from,
            to);
    Map<LocalDate, DailySalesMetric> ours = new HashMap<>();
    for (DailySalesMetric day : sales.dailySales(from, to)) ours.put(day.tradingDate(), day);

    List<PlatformFigureComparison> out = new ArrayList<>(rows.size());
    for (Row row : rows) {
      Counterpart counterpart =
          "LIGHTSPEED_PORTAL".equals(row.source())
                  && "sales-summary".equals(row.report())
                  && "DAY".equals(row.kind())
              ? LIGHTSPEED_DAILY.get(row.metric())
              : null;
      if (counterpart == null
          && "CTB_PORTAL".equals(row.source())
          && "food-pl".equals(row.report())) {
        if ("purchases".equals(row.metric()) && "PERIOD".equals(row.kind())) {
          BigDecimal mine = purchases(row.start(), row.end());
          out.add(compared(row, "inventory.purchases", mine, status(row.value(), mine)));
          continue;
        }
        if ("stock-value".equals(row.metric()) && row.scope().startsWith("stocktake:")) {
          BigDecimal mine =
              stocktakeValue(row.scope().substring("stocktake:".length()), row.start());
          out.add(compared(row, "stock-count.value", mine, status(row.value(), mine)));
          continue;
        }
      }
      if (counterpart == null) {
        String key = row.source() + "|" + row.report() + "|" + row.metric();
        Status status = PLATFORM_ONLY.contains(key) ? Status.PLATFORM_ONLY : Status.NOT_COMPARED;
        out.add(compared(row, null, null, status));
        continue;
      }
      DailySalesMetric day = ours.get(row.start());
      BigDecimal mine = day == null ? null : counterpart.read().apply(day);
      out.add(compared(row, counterpart.ourMetric(), mine, status(row.value(), mine)));
    }
    return out;
  }

  private BigDecimal purchases(LocalDate start, LocalDate end) {
    var recordedThrough = inventory.purchasesRecordedThrough();
    if (recordedThrough.isEmpty() || recordedThrough.get().isBefore(end)) return null;
    List<BigDecimal> days =
        inventory.dailyInventory(start, end).stream()
            .map(InventoryMetric::purchases)
            .filter(java.util.Objects::nonNull)
            .toList();
    return days.isEmpty() ? null : days.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
  }

  private BigDecimal stocktakeValue(String stocktakeId, LocalDate date) {
    return stock.stockCounts(date, date).stream()
        .filter(c -> String.valueOf(c.stocktakeId()).equals(stocktakeId))
        .map(WeeklyInventoryQuery.StockCount::value)
        .findFirst()
        .orElse(null);
  }

  static Status status(BigDecimal platform, BigDecimal ours) {
    if (ours == null) return Status.OURS_MISSING;
    return platform.subtract(ours).abs().compareTo(MONEY_TOLERANCE) <= 0
        ? Status.AGREES
        : Status.DISAGREES;
  }

  private static PlatformFigureComparison compared(
      Row row, String ourMetric, BigDecimal ours, Status status) {
    return new PlatformFigureComparison(
        row.source(),
        row.report(),
        row.metric(),
        row.scope(),
        row.kind(),
        row.start(),
        row.end(),
        row.unit(),
        row.taxBasis(),
        row.value(),
        ourMetric,
        ours,
        ours == null ? null : row.value().subtract(ours),
        status,
        row.capturedAt());
  }
}
