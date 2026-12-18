package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.DailySalesMetric;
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

  private record RawSales(BigDecimal gross, BigDecimal net, BigDecimal gst) {
    RawSales plus(RawSales other) {
      return new RawSales(gross.add(other.gross), net.add(other.net), gst.add(other.gst));
    }
  }

  private static final RawSales NONE =
      new RawSales(BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO);

  private record Counterpart(
      String ourMetric,
      Function<RawSales, BigDecimal> raw,
      Function<DailySalesMetric, BigDecimal> resolved) {}

  private static final Map<String, Counterpart> LIGHTSPEED_DAILY =
      Map.of(
          "gross-sales",
          new Counterpart(
              "lightspeed-daily-sales.gross-before-refunds",
              RawSales::gross,
              DailySalesMetric::grossSales),
          "net-sales",
          new Counterpart(
              "lightspeed-daily-sales.net-before-refunds",
              RawSales::net,
              DailySalesMetric::netSales),
          "sales-tax",
          new Counterpart(
              "lightspeed-daily-sales.gst-before-refunds", RawSales::gst, DailySalesMetric::gst));

  static final String VENUE_OUTLET = "Goldy's Tavern - DTP";

  private static final Map<String, String> CATEGORY_ALIASES =
      Map.of("Products in multiple categories", "Multiple Categories");

  private static final java.util.Set<String> PLATFORM_ONLY =
      java.util.Set.of(
          "LIGHTSPEED_PORTAL|reconciliation|takings-recorded",
          "LIGHTSPEED_PORTAL|reconciliation|takings-variance",
          "LIGHTSPEED_PORTAL|wastage|wastage-tax",
          "LIGHTSPEED_PORTAL|wastage|wastage-total-cost",
          "LIGHTSPEED_PORTAL|wastage|wastage-lost-sales",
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
    Map<LocalDate, DailySalesMetric> resolved = new HashMap<>();
    for (DailySalesMetric day : sales.dailySales(from, to)) resolved.put(day.tradingDate(), day);
    Ours ours =
        new Ours(
            resolved,
            rawLightspeedSales(from, to),
            saleItems(from, to),
            ctbWastage(from, to),
            takingsRecorded(rows));
    List<PlatformFigureComparison> out = new ArrayList<>(rows.size());
    for (Row row : rows) out.add(comparison(row, ours));
    return out;
  }

  private record SaleItems(
      java.util.Set<LocalDate> days,
      Map<String, BigDecimal> byCategory,
      Map<String, BigDecimal> byHour,
      Map<LocalDate, BigDecimal> refunds,
      Map<LocalDate, RawSales> refundsAddedBack) {
    BigDecimal value(Map<String, BigDecimal> totals, LocalDate day, String key) {
      return days.contains(day) ? totals.getOrDefault(day + "|" + key, BigDecimal.ZERO) : null;
    }
  }

  private record Ours(
      Map<LocalDate, DailySalesMetric> resolved,
      Map<LocalDate, RawSales> raw,
      SaleItems items,
      Map<LocalDate, BigDecimal> ctbWastage,
      Map<String, BigDecimal> takingsRecorded) {}

  private PlatformFigureComparison comparison(Row row, Ours ours) {
    String report = row.source() + "|" + row.report();
    switch (report) {
      case "LIGHTSPEED_PORTAL|sales-summary" -> {
        Counterpart counterpart =
            "DAY".equals(row.kind()) ? LIGHTSPEED_DAILY.get(row.metric()) : null;
        if (counterpart != null) return lightspeedDaily(row, counterpart, ours);
      }
      case "LIGHTSPEED_PORTAL|reconciliation" -> {
        if ("takings-counted".equals(row.metric())) {
          BigDecimal recorded = ours.takingsRecorded().get(row.scope() + "|" + row.start());
          return compared(
              row, "lightspeed-portal.takings-recorded", recorded, status(row.value(), recorded));
        }
      }
      case "LIGHTSPEED_PORTAL|sales-by-category" -> {
        if ("category-gross-sales".equals(row.metric()) && row.scope().startsWith("category:")) {
          String category =
              CATEGORY_ALIASES.getOrDefault(row.scope().substring(9), row.scope().substring(9));
          BigDecimal mine = ours.items().value(ours.items().byCategory(), row.start(), category);
          return compared(row, "sale-items.gross-by-category", mine, status(row.value(), mine));
        }
      }
      case "LIGHTSPEED_PORTAL|hourly-sales" -> {
        if ("hourly-gross-sales".equals(row.metric()) && row.scope().startsWith("hour:")) {
          String hour = String.valueOf(Integer.parseInt(row.scope().substring(5)));
          BigDecimal mine = ours.items().value(ours.items().byHour(), row.start(), hour);
          return compared(row, "sale-items.gross-by-hour", mine, status(row.value(), mine));
        }
      }
      case "LIGHTSPEED_PORTAL|refunds" -> {
        if ("refund-amount".equals(row.metric())) {
          BigDecimal mine =
              ours.items().days().contains(row.start())
                  ? ours.items().refunds().getOrDefault(row.start(), BigDecimal.ZERO)
                  : null;
          return compared(row, "sale-items.refunds", mine, status(row.value(), mine));
        }
      }
      case "LIGHTSPEED_PORTAL|wastage" -> {
        if ("wastage-net-cost".equals(row.metric())) {
          BigDecimal mine = ours.ctbWastage().get(row.start());
          return compared(
              row,
              "ctb-wastage.cost",
              mine,
              mine == null ? Status.NOT_COMPARED : Status.DIFFERENCE);
        }
      }
      case "CTB_PORTAL|food-pl" -> {
        if ("purchases".equals(row.metric()) && "PERIOD".equals(row.kind())) {
          BigDecimal mine = invoiceTotals(row.start(), row.end());
          return compared(row, "invoice.total-inc-tax", mine, status(row.value(), mine));
        }
        if ("stock-value".equals(row.metric()) && row.scope().startsWith("stocktake:")) {
          BigDecimal mine =
              stocktakeValue(row.scope().substring("stocktake:".length()), row.start());
          return compared(row, "stock-count.value", mine, status(row.value(), mine));
        }
      }
      case "CTB_PORTAL|missing-revenue" -> {
        return compared(
            row,
            null,
            null,
            VENUE_OUTLET.equals(row.scope()) ? Status.PLATFORM_ONLY : Status.NOT_COMPARED);
      }
      default -> {}
    }
    Status status =
        PLATFORM_ONLY.contains(report + "|" + row.metric())
            ? Status.PLATFORM_ONLY
            : Status.NOT_COMPARED;
    return compared(row, null, null, status);
  }

  private static PlatformFigureComparison lightspeedDaily(
      Row row, Counterpart counterpart, Ours ours) {
    RawSales day = ours.raw().get(row.start());
    BigDecimal raw = day == null ? null : counterpart.raw().apply(day);
    BigDecimal mine =
        day == null
            ? null
            : counterpart
                .raw()
                .apply(day.plus(ours.items().refundsAddedBack().getOrDefault(row.start(), NONE)));
    DailySalesMetric resolvedDay = ours.resolved().get(row.start());
    BigDecimal resolvedValue =
        resolvedDay == null ? null : counterpart.resolved().apply(resolvedDay);
    return compared(
        row,
        counterpart.ourMetric(),
        mine,
        status(row.value(), mine),
        raw == null || resolvedValue == null ? null : resolvedValue.subtract(raw));
  }

  private static Map<String, BigDecimal> takingsRecorded(List<Row> rows) {
    Map<String, BigDecimal> out = new HashMap<>();
    for (Row row : rows)
      if ("LIGHTSPEED_PORTAL".equals(row.source())
          && "reconciliation".equals(row.report())
          && "takings-recorded".equals(row.metric()))
        out.put(row.scope() + "|" + row.start(), row.value());
    return out;
  }

  private SaleItems saleItems(LocalDate from, LocalDate to) {
    java.util.Set<LocalDate> days = new java.util.HashSet<>();
    Map<String, BigDecimal> byCategory = new HashMap<>();
    Map<String, BigDecimal> byHour = new HashMap<>();
    Map<LocalDate, BigDecimal> refunds = new HashMap<>();
    Map<LocalDate, RawSales> refundsAddedBack = new HashMap<>();
    jdbc.query(
        """
        select trading_date, coalesce(category_name, ''),
               extract(hour from sale_closed_ten_minute_time)::int, sale_type, sum(amount),
               sum(total_tax)from canonical_sale_item
         where source_system = 'LIGHTSPEED' and superseded_at is null and valid_to is null
           and trading_date between ? and ?
         group by 1, 2, 3, 4
        """,
        rs -> {
          LocalDate day = rs.getObject(1, LocalDate.class);
          BigDecimal amount = rs.getBigDecimal(5) == null ? BigDecimal.ZERO : rs.getBigDecimal(5);
          boolean refund = "Refund".equalsIgnoreCase(rs.getString(4));
          days.add(day);
          byCategory.merge(day + "|" + rs.getString(2), amount, BigDecimal::add);
          Integer hour = (Integer) rs.getObject(3);
          if (!refund && hour != null) byHour.merge(day + "|" + hour, amount, BigDecimal::add);
          if (refund) {
            BigDecimal tax = rs.getBigDecimal(6) == null ? BigDecimal.ZERO : rs.getBigDecimal(6);
            refunds.merge(day, amount.negate(), BigDecimal::add);
            refundsAddedBack.merge(
                day,
                new RawSales(amount.negate(), amount.subtract(tax).negate(), tax.negate()),
                RawSales::plus);
          }
        },
        from,
        to);
    return new SaleItems(days, byCategory, byHour, refunds, refundsAddedBack);
  }

  private Map<LocalDate, BigDecimal> ctbWastage(LocalDate from, LocalDate to) {
    Map<LocalDate, BigDecimal> out = new HashMap<>();
    jdbc.query(
        """
        select wastage_date, sum(cost)
          from canonical_wastage
         where source_system = 'CTB' and superseded_at is null and valid_to is null
           and wastage_date between ? and ? and cost is not null
         group by 1
        """,
        rs -> {
          out.put(rs.getObject(1, LocalDate.class), rs.getBigDecimal(2));
        },
        from,
        to);
    return out;
  }

  @Override
  @Transactional(readOnly = true, timeout = 30)
  public List<InvoiceLineMismatch> invoiceLineMismatches(LocalDate from, LocalDate to) {
    return jdbc.query(
        """
        select i.invoice_date, i.supplier_name, i.invoice_number, i.amount_ex_tax,
               sum(l.line_total)
          from canonical_invoice i
          join canonical_invoice_line l
            on l.invoice_logical_id = i.logical_entity_id
           and l.superseded_at is null and l.valid_to is null
         where i.source_system = 'CTB' and i.superseded_at is null and i.valid_to is null
           and i.amount_ex_tax is not null and i.invoice_date between ? and ?
         group by i.logical_entity_id, i.invoice_date, i.supplier_name, i.invoice_number,
                  i.amount_ex_tax
        having abs(sum(l.line_total) - i.amount_ex_tax) > ?
         order by i.invoice_date, i.supplier_name, i.invoice_number
        """,
        (rs, i) ->
            new InvoiceLineMismatch(
                rs.getObject(1, LocalDate.class),
                rs.getString(2),
                rs.getString(3),
                rs.getBigDecimal(4),
                rs.getBigDecimal(5),
                rs.getBigDecimal(5).subtract(rs.getBigDecimal(4))),
        from,
        to,
        MONEY_TOLERANCE);
  }

  private Map<LocalDate, RawSales> rawLightspeedSales(LocalDate from, LocalDate to) {
    Map<LocalDate, RawSales> out = new HashMap<>();
    jdbc.query(
        """
        select trading_date, total_sales, net_total, gst_total
          from canonical_daily_sales
         where source_system = 'LIGHTSPEED' and superseded_at is null and valid_to is null
           and trading_date between ? and ?
        """,
        rs -> {
          out.put(
              rs.getObject(1, LocalDate.class),
              new RawSales(rs.getBigDecimal(2), rs.getBigDecimal(3), rs.getBigDecimal(4)));
        },
        from,
        to);
    return out;
  }

  private BigDecimal invoiceTotals(LocalDate start, LocalDate end) {
    var recordedThrough = inventory.purchasesRecordedThrough();
    if (recordedThrough.isEmpty() || recordedThrough.get().isBefore(end)) return null;
    return jdbc.queryForObject(
        """
        select sum(total_amount)
          from canonical_invoice
         where source_system = 'CTB' and superseded_at is null and valid_to is null
           and invoice_date between ? and ?
        """,
        BigDecimal.class,
        start,
        end);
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
    return compared(row, ourMetric, ours, status, null);
  }

  private static PlatformFigureComparison compared(
      Row row, String ourMetric, BigDecimal ours, Status status, BigDecimal resolvedMinusOurs) {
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
        resolvedMinusOurs,
        status,
        row.capturedAt());
  }
}
