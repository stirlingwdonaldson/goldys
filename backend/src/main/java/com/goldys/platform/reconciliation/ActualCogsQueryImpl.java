package com.goldys.platform.reconciliation;

import com.goldys.platform.config.VenueClock;
import com.goldys.platform.semantic.ActualCogsQuery;
import com.goldys.platform.semantic.InventoryMetricsQuery;
import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ActualCogsQueryImpl implements ActualCogsQuery {
  private static final DateTimeFormatter DAY =
      DateTimeFormatter.ofPattern("EEE d MMM", Locale.ENGLISH);

  private record Count(
      int stocktakeId, LocalDate date, BigDecimal value, Boolean partial, String outlet) {
    String label() {
      return "stocktake " + stocktakeId + " on " + date.format(DAY);
    }

    String unusable() {
      if (value == null || value.signum() <= 0) return label() + " has no stock value";
      if (Boolean.TRUE.equals(partial)) return label() + " is partial";
      if (!STOCKTAKE_OUTLET.equals(outlet))
        return label() + (outlet == null ? " has no outlet" : " is for " + outlet);
      return null;
    }
  }

  private record Opening(Stocktake stocktake, String missing) {}

  private record Purchases(
      BigDecimal exGst, int invoices, int withoutExGst, Map<String, BigDecimal> byGl) {
    BigDecimal gl(String code) {
      return byGl.getOrDefault(code, BigDecimal.ZERO);
    }

    BigDecimal otherGl() {
      return byGl.entrySet().stream()
          .filter(e -> e.getKey() != null && !COGS_GLS.contains(e.getKey()))
          .map(Map.Entry::getValue)
          .reduce(BigDecimal.ZERO, BigDecimal::add);
    }
  }

  /** Counted value by resolved GL code; null holds lines with no code. */
  private record CountedLines(Map<String, BigDecimal> byGl, BigDecimal total) {}

  private static final Set<String> COGS_GLS = Set.of(FOOD_GL, BEV_GL);

  private final JdbcTemplate jdbc;
  private final InventoryMetricsQuery inventory;
  private final VenueClock clock;

  public ActualCogsQueryImpl(JdbcTemplate jdbc, InventoryMetricsQuery inventory, VenueClock clock) {
    this.jdbc = jdbc;
    this.inventory = inventory;
    this.clock = clock;
  }

  @Override
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ, timeout = 30)
  public List<Week> weeks(LocalDate from, LocalDate to) {
    LocalDate first = from.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    if (to.isBefore(first)) return List.of();
    LocalDate lastSunday = to.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).plusDays(6);
    List<Count> counts =
        counts(
            first.minusDays(TYPICAL_VALUE_DAYS),
            lastSunday.plusDays(CLOSING_WINDOW_DAYS + TYPICAL_VALUE_DAYS));
    Map<LocalDate, Purchases> purchases = purchases(first, lastSunday);
    Map<LocalDate, BigDecimal> ctb = ctbCogs(first, lastSunday);
    Optional<LocalDate> recordedThrough = inventory.purchasesRecordedThrough();
    LocalDate today = LocalDate.now(clock.clock());

    List<Opening[]> sides = new ArrayList<>();
    Set<Integer> chosen = new HashSet<>();
    for (LocalDate monday = first; !monday.isAfter(to); monday = monday.plusWeeks(1)) {
      Opening opening = stockAfter(counts, monday.minusDays(1), today, "open");
      Opening closing = stockAfter(counts, monday.plusDays(6), today, "close");
      sides.add(new Opening[] {opening, closing});
      for (Opening side : sides.getLast())
        if (side.stocktake() != null) chosen.add(side.stocktake().stocktakeId());
    }
    Map<Integer, CountedLines> lines = countedLines(chosen);

    List<Week> weeks = new ArrayList<>();
    int index = 0;
    for (LocalDate monday = first; !monday.isAfter(to); monday = monday.plusWeeks(1)) {
      LocalDate sunday = monday.plusDays(6);
      Opening opening = sides.get(index)[0], closing = sides.get(index)[1];
      index++;
      Purchases bought =
          purchases.getOrDefault(monday, new Purchases(BigDecimal.ZERO, 0, 0, new HashMap<>()));
      String purchasesMissing =
          recordedThrough.isEmpty() || recordedThrough.get().isBefore(sunday)
              ? "Invoices are recorded only through "
                  + recordedThrough.map(d -> d.format(DAY)).orElse("no date yet")
              : bought.withoutExGst() > 0
                  ? bought.withoutExGst()
                      + (bought.withoutExGst() == 1 ? " invoice has" : " invoices have")
                      + " no ex-GST amount"
                  : null;
      Stocktake open = split(opening.stocktake(), lines);
      Stocktake close = split(closing.stocktake(), lines);
      BigDecimal food = bought.gl(FOOD_GL), bev = bought.gl(BEV_GL);
      BigDecimal unclassified = bought.gl(null);

      String missing =
          opening.missing() != null
              ? opening.missing()
              : closing.missing() != null
                  ? closing.missing()
                  : purchasesMissing != null
                      ? purchasesMissing
                      : unsplit(open, lines) != null
                          ? unsplit(open, lines)
                          : unsplit(close, lines) != null
                              ? unsplit(close, lines)
                              : unclassified.compareTo(food.add(bev)) > 0
                                  ? "Most of this week's invoice lines have no GL code in CTB"
                                  : null;
      Side foodSide = null, bevSide = null;
      BigDecimal cogs = null;
      if (missing == null) {
        foodSide = side(open.food(), food, close.food());
        bevSide = side(open.bev(), bev, close.bev());
        cogs = foodSide.cogs().add(bevSide.cogs());
      }
      BigDecimal theirs = ctb.get(monday);
      weeks.add(
          new Week(
              monday,
              sunday,
              open,
              close,
              purchasesMissing == null ? food.add(bev) : null,
              bought.invoices(),
              cogs,
              missing,
              theirs,
              cogs == null || theirs == null ? null : cogs.subtract(theirs),
              foodSide,
              bevSide,
              purchasesMissing == null ? bought.otherGl() : null,
              purchasesMissing == null ? unclassified : null));
    }
    return List.copyOf(weeks);
  }

  private static Side side(BigDecimal opening, BigDecimal purchases, BigDecimal closing) {
    return new Side(opening, purchases, closing, opening.add(purchases).subtract(closing));
  }

  /** Splits the header value by the counted lines' Food and Bev share. */
  private static Stocktake split(Stocktake stocktake, Map<Integer, CountedLines> lines) {
    if (stocktake == null) return null;
    CountedLines counted = lines.get(stocktake.stocktakeId());
    if (counted == null || counted.total().signum() <= 0) return stocktake;
    return new Stocktake(
        stocktake.stocktakeId(),
        stocktake.date(),
        stocktake.value(),
        share(stocktake.value(), counted.byGl().get(FOOD_GL), counted.total()),
        share(stocktake.value(), counted.byGl().get(BEV_GL), counted.total()));
  }

  private static BigDecimal share(BigDecimal header, BigDecimal part, BigDecimal total) {
    if (part == null) return BigDecimal.ZERO;
    return header.multiply(part).divide(total, 4, java.math.RoundingMode.HALF_UP);
  }

  private static String label(Stocktake stocktake) {
    return "stocktake " + stocktake.stocktakeId() + " on " + stocktake.date().format(DAY);
  }

  private static String unsplit(Stocktake stocktake, Map<Integer, CountedLines> lines) {
    CountedLines counted = lines.get(stocktake.stocktakeId());
    if (counted == null || counted.total().signum() <= 0)
      return label(stocktake) + " has no counted lines to split by Food and Bev";
    BigDecimal unknown = counted.byGl().getOrDefault(null, BigDecimal.ZERO);
    if (unknown.multiply(BigDecimal.TWO).compareTo(counted.total()) > 0)
      return "Most of " + label(stocktake) + " has no GL code in CTB";
    return null;
  }

  private static Opening stockAfter(
      List<Count> counts, LocalDate sunday, LocalDate today, String verb) {
    LocalDate start = sunday.plusDays(1), end = sunday.plusDays(CLOSING_WINDOW_DAYS);
    List<String> unusable = new ArrayList<>();
    for (Count count : counts) {
      if (count.date().isBefore(start) || count.date().isAfter(end)) continue;
      String why = count.unusable();
      if (why == null) why = shortOfTypical(count, counts);
      if (why == null)
        return new Opening(
            new Stocktake(count.stocktakeId(), count.date(), count.value(), null, null), null);
      unusable.add(why);
    }
    String window = start.format(DAY) + " to " + end.format(DAY);
    if (!unusable.isEmpty())
      return new Opening(
          null, "No usable stocktake to " + verb + " the week: " + String.join("; ", unusable));
    if (!end.isBefore(today))
      return new Opening(
          null, "Waiting for a stocktake from " + window + " to " + verb + " the week");
    return new Opening(null, "No stocktake from " + window + " to " + verb + " the week");
  }

  private static String shortOfTypical(Count count, List<Count> counts) {
    List<BigDecimal> nearby =
        counts.stream()
            .filter(c -> c != count && c.unusable() == null)
            .filter(
                c ->
                    Math.abs(c.date().toEpochDay() - count.date().toEpochDay())
                        <= TYPICAL_VALUE_DAYS)
            .map(Count::value)
            .sorted()
            .toList();
    if (nearby.isEmpty()) return null;
    int middle = nearby.size() / 2;
    BigDecimal typical =
        nearby.size() % 2 == 1
            ? nearby.get(middle)
            : nearby.get(middle - 1).add(nearby.get(middle)).divide(BigDecimal.TWO);
    if (count.value().multiply(BigDecimal.TWO).compareTo(typical) >= 0) return null;
    return count.label()
        + " is "
        + dollars(count.value())
        + ", under half the usual "
        + dollars(typical);
  }

  private static String dollars(BigDecimal value) {
    return "$" + String.format(Locale.ENGLISH, "%,.0f", value);
  }

  private List<Count> counts(LocalDate from, LocalDate to) {
    return jdbc.query(
        """
        select stocktake_id, stocktake_date, total_stock_value, is_partial, outlet_name
          from canonical_stocktake
         where source_system = 'CTB' and superseded_at is null and valid_to is null
           and stocktake_date between ? and ?
         order by stocktake_date, stocktake_id
        """,
        (rs, i) ->
            new Count(
                rs.getInt(1),
                rs.getObject(2, LocalDate.class),
                rs.getBigDecimal(3),
                rs.getObject(4, Boolean.class),
                rs.getString(5)),
        from,
        to);
  }

  private static String current(String alias) {
    return "%1$s.source_system = 'CTB' and %1$s.superseded_at is null and %1$s.valid_to is null"
        .formatted(alias);
  }

  /**
   * Each invoice's ex-GST header amount is spread over its lines' GL codes in proportion to the
   * line totals, so freight and rounding follow the goods. A line takes its stock item's code, else
   * its supplier's. An invoice with no lines, or whose lines net to zero, takes its supplier's
   * code.
   */
  private Map<LocalDate, Purchases> purchases(LocalDate from, LocalDate to) {
    record Invoice(LocalDate week, BigDecimal exGst, String supplierGl) {}
    Map<java.util.UUID, Invoice> invoices = new java.util.LinkedHashMap<>();
    jdbc.query(
        """
        select i.logical_entity_id, date_trunc('week', i.invoice_date)::date, i.amount_ex_tax,
               g.gl_code
          from canonical_invoice i
          left join canonical_gl_code g
            on g.subject_kind = 'SUPPLIER' and %s
           and g.subject_key = lower(regexp_replace(btrim(i.supplier_name), '\\s+', ' ', 'g'))
         where i.source_system = 'CTB' and i.superseded_at is null and i.valid_to is null
           and i.invoice_date between ? and ?
        """
            .formatted(current("g")),
        rs -> {
          invoices.put(
              rs.getObject(1, java.util.UUID.class),
              new Invoice(rs.getObject(2, LocalDate.class), rs.getBigDecimal(3), rs.getString(4)));
        },
        from,
        to);
    Map<java.util.UUID, Map<String, BigDecimal>> lineGl = new HashMap<>();
    jdbc.query(
        """
        select coalesce(l.invoice_logical_id,
                        (select i.logical_entity_id from canonical_invoice i
                          where i.source_system = 'CTB' and i.superseded_at is null
                            and i.valid_to is null and i.invoice_number = l.invoice_number
                            and i.invoice_date = l.invoice_date
                          order by i.logical_entity_id limit 1)),
               g.gl_code, sum(l.line_total)
          from canonical_invoice_line l
          left join canonical_gl_code g
            on g.subject_kind = 'STOCK_ITEM' and %s and g.subject_key = btrim(l.stock_code)
         where l.source_system = 'CTB' and l.superseded_at is null and l.valid_to is null
           and l.invoice_date between ? and ?
         group by 1, 2
        """
            .formatted(current("g")),
        rs -> {
          var id = rs.getObject(1, java.util.UUID.class);
          if (id != null)
            lineGl
                .computeIfAbsent(id, k -> new HashMap<>())
                .put(rs.getString(2), rs.getBigDecimal(3));
        },
        from,
        to);

    Map<LocalDate, BigDecimal> exGst = new HashMap<>();
    Map<LocalDate, Integer> count = new HashMap<>(), withoutExGst = new HashMap<>();
    Map<LocalDate, Map<String, BigDecimal>> byGl = new HashMap<>();
    invoices.forEach(
        (id, invoice) -> {
          count.merge(invoice.week(), 1, Integer::sum);
          if (invoice.exGst() == null) {
            withoutExGst.merge(invoice.week(), 1, Integer::sum);
            return;
          }
          exGst.merge(invoice.week(), invoice.exGst(), BigDecimal::add);
          Map<String, BigDecimal> week = byGl.computeIfAbsent(invoice.week(), k -> new HashMap<>());
          allocate(invoice.exGst(), invoice.supplierGl(), lineGl.getOrDefault(id, Map.of()))
              .forEach((gl, amount) -> week.merge(gl, amount, BigDecimal::add));
        });
    Map<LocalDate, Purchases> out = new HashMap<>();
    for (LocalDate week : count.keySet())
      out.put(
          week,
          new Purchases(
              exGst.getOrDefault(week, BigDecimal.ZERO),
              count.get(week),
              withoutExGst.getOrDefault(week, 0),
              byGl.getOrDefault(week, new HashMap<>())));
    return out;
  }

  static Map<String, BigDecimal> allocate(
      BigDecimal header, String supplierGl, Map<String, BigDecimal> lines) {
    Map<String, BigDecimal> byGl = new HashMap<>();
    lines.forEach(
        (gl, amount) -> byGl.merge(gl == null ? supplierGl : gl, amount, BigDecimal::add));
    BigDecimal total = byGl.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
    Map<String, BigDecimal> out = new HashMap<>();
    if (total.signum() == 0) {
      out.put(supplierGl, header);
      return out;
    }
    byGl.forEach(
        (gl, amount) ->
            out.put(gl, header.multiply(amount).divide(total, 4, java.math.RoundingMode.HALF_UP)));
    return out;
  }

  /**
   * Counted value per stocktake by GL code: the stock item's code, else its supplier's. Counted
   * recipes (the bar's batched cocktails and syrups) are Bev.
   */
  private Map<Integer, CountedLines> countedLines(Set<Integer> stocktakeIds) {
    Map<Integer, Map<String, BigDecimal>> byGl = new HashMap<>();
    if (stocktakeIds.isEmpty()) return Map.of();
    jdbc.query(
        """
        select c.stocktake_id,
               coalesce(gi.gl_code, gs.gl_code,
                        case when c.recipe_id is not null then '%s' end),
               sum(c.line_value)
          from canonical_stock_count c
          left join canonical_gl_code gi
            on gi.subject_kind = 'STOCK_ITEM' and %s and gi.subject_key = btrim(c.stock_code)
          left join canonical_gl_code gs
            on gs.subject_kind = 'SUPPLIER' and %s
           and gs.subject_key = lower(regexp_replace(btrim(c.supplier_name), '\\s+', ' ', 'g'))
         where c.source_system = 'CTB' and c.superseded_at is null and c.valid_to is null
           and c.stocktake_id = any(?) and c.line_value is not null
         group by 1, 2
        """
            .formatted(BEV_GL, current("gi"), current("gs")),
        rs -> {
          byGl.computeIfAbsent(rs.getInt(1), k -> new HashMap<>())
              .put(rs.getString(2), rs.getBigDecimal(3));
        },
        (Object) stocktakeIds.toArray(Integer[]::new));
    Map<Integer, CountedLines> out = new HashMap<>();
    byGl.forEach(
        (id, values) ->
            out.put(
                id,
                new CountedLines(
                    values, values.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add))));
    return out;
  }

  private Map<LocalDate, BigDecimal> ctbCogs(LocalDate from, LocalDate to) {
    Map<LocalDate, BigDecimal> out = new HashMap<>();
    jdbc.query(
        """
        select distinct on (period_start) period_start, value
          from canonical_platform_figure
         where source_system = 'CTB_PORTAL' and report = 'food-pl' and metric = 'cogs'
           and period_kind = 'PERIOD' and superseded_at is null and valid_to is null
           and period_start between ? and ? and period_end = period_start + 6
         order by period_start, captured_at desc
        """,
        rs -> {
          out.put(rs.getObject(1, LocalDate.class), rs.getBigDecimal(2));
        },
        from,
        to);
    return out;
  }
}
