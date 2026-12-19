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
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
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

  private record Side(Stocktake stocktake, String missing) {}

  private record Purchases(BigDecimal exGst, int invoices, int withoutExGst) {}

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

    List<Week> weeks = new ArrayList<>();
    for (LocalDate monday = first; !monday.isAfter(to); monday = monday.plusWeeks(1)) {
      LocalDate sunday = monday.plusDays(6);
      Side opening = stockAfter(counts, monday.minusDays(1), today, "open");
      Side closing = stockAfter(counts, sunday, today, "close");
      Purchases bought = purchases.getOrDefault(monday, new Purchases(BigDecimal.ZERO, 0, 0));
      String purchasesMissing =
          recordedThrough.isEmpty() || recordedThrough.get().isBefore(sunday)
              ? "Invoices are recorded only through "
                  + recordedThrough.map(d -> d.format(DAY)).orElse("no date yet")
              : bought.withoutExGst() > 0
                  ? bought.withoutExGst()
                      + (bought.withoutExGst() == 1 ? " invoice has" : " invoices have")
                      + " no ex-GST amount"
                  : null;
      BigDecimal purchasesExGst = purchasesMissing == null ? bought.exGst() : null;

      String missing =
          opening.missing() != null
              ? opening.missing()
              : closing.missing() != null ? closing.missing() : purchasesMissing;
      Stocktake open = opening.stocktake(), close = closing.stocktake();
      BigDecimal cogs =
          missing == null ? open.value().add(purchasesExGst).subtract(close.value()) : null;
      BigDecimal theirs = ctb.get(monday);
      weeks.add(
          new Week(
              monday,
              sunday,
              open,
              close,
              purchasesExGst,
              bought.invoices(),
              cogs,
              missing,
              theirs,
              cogs == null || theirs == null ? null : cogs.subtract(theirs)));
    }
    return List.copyOf(weeks);
  }

  private static Side stockAfter(
      List<Count> counts, LocalDate sunday, LocalDate today, String verb) {
    LocalDate start = sunday.plusDays(1), end = sunday.plusDays(CLOSING_WINDOW_DAYS);
    List<String> unusable = new ArrayList<>();
    for (Count count : counts) {
      if (count.date().isBefore(start) || count.date().isAfter(end)) continue;
      String why = count.unusable();
      if (why == null) why = shortOfTypical(count, counts);
      if (why == null)
        return new Side(new Stocktake(count.stocktakeId(), count.date(), count.value()), null);
      unusable.add(why);
    }
    String window = start.format(DAY) + " to " + end.format(DAY);
    if (!unusable.isEmpty())
      return new Side(
          null, "No usable stocktake to " + verb + " the week: " + String.join("; ", unusable));
    if (!end.isBefore(today))
      return new Side(null, "Waiting for a stocktake from " + window + " to " + verb + " the week");
    return new Side(null, "No stocktake from " + window + " to " + verb + " the week");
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

  private Map<LocalDate, Purchases> purchases(LocalDate from, LocalDate to) {
    Map<LocalDate, Purchases> out = new HashMap<>();
    jdbc.query(
        """
        select date_trunc('week', invoice_date)::date, coalesce(sum(amount_ex_tax), 0),
               count(*), count(*) filter (where amount_ex_tax is null)
          from canonical_invoice
         where source_system = 'CTB' and superseded_at is null and valid_to is null
           and invoice_date between ? and ?
         group by 1
        """,
        rs -> {
          out.put(
              rs.getObject(1, LocalDate.class),
              new Purchases(rs.getBigDecimal(2), rs.getInt(3), rs.getInt(4)));
        },
        from,
        to);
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
