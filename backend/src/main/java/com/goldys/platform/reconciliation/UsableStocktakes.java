package com.goldys.platform.reconciliation;

import static com.goldys.platform.semantic.ActualCogsQuery.MAX_UNCOUNTED_SHARE;
import static com.goldys.platform.semantic.ActualCogsQuery.PREVIOUS_COUNT_DAYS;
import static com.goldys.platform.semantic.ActualCogsQuery.STOCKTAKE_OUTLET;
import static com.goldys.platform.semantic.ActualCogsQuery.TYPICAL_VALUE_DAYS;

import com.goldys.platform.semantic.StockWastageQuery;
import com.goldys.platform.semantic.StocktakeIntervalsQuery;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
class UsableStocktakes implements StocktakeIntervalsQuery {
  private static final int LONGEST_INTERVAL_DAYS = 56;
  private static final DateTimeFormatter DAY =
      DateTimeFormatter.ofPattern("EEE d MMM", Locale.ENGLISH);

  record Count(int stocktakeId, LocalDate date, BigDecimal value, String unusable) {}

  private record Header(
      int stocktakeId,
      LocalDate date,
      BigDecimal value,
      Boolean partial,
      String outlet,
      BigDecimal lineValue) {
    String label() {
      return "stocktake " + stocktakeId + " on " + date.format(DAY);
    }

    String unusable() {
      if (value == null || value.signum() <= 0) return label() + " has no stock value";
      if (Boolean.TRUE.equals(partial)) return label() + " is partial";
      if (!STOCKTAKE_OUTLET.equals(outlet))
        return label() + (outlet == null ? " has no outlet" : " is for " + outlet);
      if (StockWastageQuery.linesMissing(value, lineValue))
        return label()
            + " has lines for only "
            + dollars(lineValue == null ? BigDecimal.ZERO : lineValue)
            + " of its "
            + dollars(value);
      return null;
    }
  }

  private final JdbcTemplate jdbc;

  UsableStocktakes(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  @Transactional(readOnly = true, timeout = 30)
  public List<Interval> usableIntervals(LocalDate closingFrom, LocalDate closingTo) {
    return intervals(between(closingFrom.minusDays(LONGEST_INTERVAL_DAYS), closingTo)).stream()
        .filter(interval -> !interval.closingDate().isBefore(closingFrom))
        .toList();
  }

  static List<Interval> intervals(List<Count> counts) {
    List<Interval> intervals = new ArrayList<>();
    Count opening = null;
    for (Count count : counts) {
      if (count.unusable() != null) continue;
      if (opening != null && opening.date().isBefore(count.date()))
        intervals.add(
            new Interval(opening.stocktakeId(), opening.date(), count.stocktakeId(), count.date()));
      opening = count;
    }
    return intervals;
  }

  List<Count> between(LocalDate from, LocalDate to) {
    List<Header> headers =
        headers(from.minusDays(TYPICAL_VALUE_DAYS), to.plusDays(TYPICAL_VALUE_DAYS));
    Map<Integer, Map<String, BigDecimal>> items = countedItems(headers);
    List<Header> usable = new ArrayList<>();
    List<Count> counts = new ArrayList<>();
    for (Header header : headers) {
      String why = header.unusable();
      if (why == null) why = shortOfTypical(header, headers);
      if (why == null) why = itemsLeftOut(header, usable, items);
      if (why == null) usable.add(header);
      if (!header.date().isBefore(from) && !header.date().isAfter(to))
        counts.add(new Count(header.stocktakeId(), header.date(), header.value(), why));
    }
    return List.copyOf(counts);
  }

  private static String itemsLeftOut(
      Header count, List<Header> usable, Map<Integer, Map<String, BigDecimal>> items) {
    Header previous =
        usable.reversed().stream()
            .filter(c -> c.date().isBefore(count.date()))
            .findFirst()
            .orElse(null);
    if (previous == null || previous.date().plusDays(PREVIOUS_COUNT_DAYS).isBefore(count.date()))
      return null;
    Map<String, BigDecimal> before = items.getOrDefault(previous.stocktakeId(), Map.of());
    Set<String> counted = items.getOrDefault(count.stocktakeId(), Map.of()).keySet();
    BigDecimal total = before.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
    List<BigDecimal> gone =
        before.entrySet().stream()
            .filter(e -> !counted.contains(e.getKey()))
            .map(Map.Entry::getValue)
            .toList();
    BigDecimal value = gone.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
    if (value.signum() <= 0 || value.compareTo(total.multiply(MAX_UNCOUNTED_SHARE)) < 0)
      return null;
    return count.label()
        + " counts none of "
        + gone.size()
        + (gone.size() == 1 ? " item" : " items")
        + " worth "
        + dollars(value)
        + " in "
        + previous.label();
  }

  private static String shortOfTypical(Header count, List<Header> counts) {
    List<BigDecimal> nearby =
        counts.stream()
            .filter(c -> c != count && c.unusable() == null)
            .filter(
                c ->
                    Math.abs(c.date().toEpochDay() - count.date().toEpochDay())
                        <= TYPICAL_VALUE_DAYS)
            .map(Header::value)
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

  private List<Header> headers(LocalDate from, LocalDate to) {
    return jdbc.query(
        """
        select s.stocktake_id, s.stocktake_date, s.total_stock_value, s.is_partial, s.outlet_name,
               (select sum(c.line_value) from canonical_stock_count c
                 where c.stocktake_id = s.stocktake_id and %s)
          from canonical_stocktake s
         where source_system = 'CTB' and superseded_at is null and valid_to is null
           and stocktake_date between ? and ?
         order by stocktake_date, stocktake_id
        """
            .formatted(current("c")),
        (rs, i) ->
            new Header(
                rs.getInt(1),
                rs.getObject(2, LocalDate.class),
                rs.getBigDecimal(3),
                rs.getObject(4, Boolean.class),
                rs.getString(5),
                rs.getBigDecimal(6)),
        from,
        to);
  }

  private Map<Integer, Map<String, BigDecimal>> countedItems(List<Header> counts) {
    Map<Integer, Map<String, BigDecimal>> out = new HashMap<>();
    Integer[] ids =
        counts.stream()
            .filter(c -> c.unusable() == null)
            .map(Header::stocktakeId)
            .toArray(Integer[]::new);
    if (ids.length == 0) return out;
    jdbc.query(
        """
        select c.stocktake_id, coalesce(nullif(btrim(c.stock_code), ''), c.product_name_key),
               coalesce(sum(c.line_value), 0)
          from canonical_stock_count c
         where %s and c.stocktake_id = any(?)
           and (c.quantity_on_hand > 0 or c.line_value > 0)
         group by 1, 2
        """
            .formatted(current("c")),
        rs -> {
          out.computeIfAbsent(rs.getInt(1), k -> new HashMap<>())
              .put(rs.getString(2), rs.getBigDecimal(3));
        },
        (Object) ids);
    return out;
  }

  private static String current(String alias) {
    return "%1$s.source_system = 'CTB' and %1$s.superseded_at is null and %1$s.valid_to is null"
        .formatted(alias);
  }
}
