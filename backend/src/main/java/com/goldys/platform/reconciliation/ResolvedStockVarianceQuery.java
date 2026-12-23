package com.goldys.platform.reconciliation;

import com.goldys.platform.reconciliation.UsableStocktakes.Count;
import com.goldys.platform.semantic.ActualCogsQuery;
import com.goldys.platform.semantic.StockVarianceQuery;
import com.goldys.platform.semantic.StocktakeIntervalsQuery.Interval;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.function.Function;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ResolvedStockVarianceQuery implements StockVarianceQuery {
  private static final int LONGEST_INTERVAL_DAYS = 56;

  private final JdbcTemplate jdbc;
  private final UsableStocktakes stocktakes;

  public ResolvedStockVarianceQuery(JdbcTemplate jdbc, UsableStocktakes stocktakes) {
    this.jdbc = jdbc;
    this.stocktakes = stocktakes;
  }

  private record Report(UUID id, Instant recordedAt) {}

  private record Line(
      GroupKey group,
      String stockCode,
      String description,
      String category,
      BigDecimal unitCost,
      BigDecimal opening,
      BigDecimal closing,
      BigDecimal sold,
      BigDecimal amount) {
    boolean counted() {
      return opening.signum() != 0 || closing.signum() != 0;
    }

    boolean countedOnce() {
      return (opening.signum() == 0) != (closing.signum() == 0);
    }

    boolean salesRecorded() {
      return sold.signum() != 0;
    }
  }

  @Override
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ, timeout = 30)
  public Periods periods(LocalDate from, LocalDate to) {
    List<Count> counts =
        stocktakes.between(
            from.minusDays(LONGEST_INTERVAL_DAYS), to.plusDays(LONGEST_INTERVAL_DAYS));
    List<Period> periods =
        UsableStocktakes.intervals(counts).stream()
            .filter(i -> !i.openingDate().isAfter(to) && i.closingDate().isAfter(from))
            .map(interval -> period(interval, counts))
            .toList();
    List<String> skipped =
        counts.stream()
            .filter(c -> c.unusable() != null)
            .filter(c -> !c.date().isBefore(from) && !c.date().isAfter(to.plusDays(1)))
            .map(Count::unusable)
            .toList();
    return new Periods(periods, skipped);
  }

  private Period period(Interval interval, List<Count> counts) {
    String missing = sharedDate(interval, counts);
    Report report = missing == null ? report(interval) : null;
    if (missing == null && report == null)
      missing = "CTB's variance report for these stocktakes has not been brought in yet";
    List<Group> groups = new ArrayList<>();
    if (report != null) {
      List<Line> lines = lines(report.id(), interval);
      for (GroupKey key : GroupKey.values())
        groups.add(group(key, lines.stream().filter(l -> l.group() == key).toList()));
    }
    return new Period(
        interval.openingStocktakeId(),
        interval.openingDate(),
        interval.closingStocktakeId(),
        interval.closingDate(),
        report == null ? null : report.recordedAt(),
        missing,
        List.copyOf(groups));
  }

  private static String sharedDate(Interval interval, List<Count> counts) {
    return counts.stream()
        .filter(
            c ->
                c.stocktakeId() != interval.openingStocktakeId()
                    && c.stocktakeId() != interval.closingStocktakeId())
        .filter(
            c -> c.date().equals(interval.openingDate()) || c.date().equals(interval.closingDate()))
        .filter(c -> c.value() != null && c.value().signum() > 0)
        .findFirst()
        .map(
            c ->
                "Stocktake "
                    + c.stocktakeId()
                    + " has the same date, and CTB's report can't tell the two apart")
        .orElse(null);
  }

  private static Group group(GroupKey key, List<Line> lines) {
    List<Line> counted = lines.stream().filter(Line::counted).toList();
    List<Line> unsold = counted.stream().filter(l -> !l.salesRecorded()).toList();
    String missing = missing(key, counted.size(), lines.size());
    boolean known = missing == null;
    return new Group(
        key,
        known ? total(counted, Line::amount) : null,
        known ? total(counted, l -> l.amount().min(BigDecimal.ZERO)) : null,
        known ? total(counted, l -> l.amount().max(BigDecimal.ZERO)) : null,
        known ? total(counted, l -> l.opening().multiply(l.unitCost())) : null,
        known ? total(counted, l -> l.closing().multiply(l.unitCost())) : null,
        counted.size(),
        lines.size() - counted.size(),
        (int) counted.stream().filter(Line::countedOnce).count(),
        unsold.size(),
        known ? total(unsold, Line::amount) : null,
        missing,
        known
            ? counted.stream()
                .sorted(Comparator.comparing((Line l) -> l.amount().abs()).reversed())
                .limit(LARGEST_ITEMS)
                .map(
                    l ->
                        new Item(
                            l.stockCode(),
                            l.description(),
                            l.category(),
                            cents(l.amount()),
                            l.salesRecorded(),
                            l.countedOnce()))
                .toList()
            : List.of());
  }

  private static String missing(GroupKey key, int counted, int items) {
    if (counted == 0) return "No items were counted";
    if (new BigDecimal(counted).compareTo(MIN_COUNTED_SHARE.multiply(new BigDecimal(items))) >= 0)
      return null;
    return "Only "
        + counted
        + " of "
        + items
        + " items were counted"
        + (key == GroupKey.FOOD ? ": the kitchen has no current count" : "");
  }

  private static BigDecimal total(List<Line> lines, Function<Line, BigDecimal> value) {
    return cents(lines.stream().map(value).reduce(BigDecimal.ZERO, BigDecimal::add));
  }

  private static BigDecimal cents(BigDecimal value) {
    return value.setScale(2, RoundingMode.HALF_UP);
  }

  private Report report(Interval interval) {
    return jdbc
        .query(
            "select id, recorded_at from canonical_stock_variance_report where source_system='CTB' and superseded_at is null and valid_to is null and opening_date=? and closing_date=?",
            (rs, n) -> new Report(rs.getObject(1, UUID.class), rs.getTimestamp(2).toInstant()),
            interval.openingDate(),
            interval.closingDate())
        .stream()
        .findFirst()
        .orElse(null);
  }

  private List<Line> lines(UUID report, Interval interval) {
    String current =
        "%1$s.source_system = 'CTB' and %1$s.superseded_at is null and %1$s.valid_to is null";
    return jdbc.query(
        """
        with suppliers as (
          select distinct on (btrim(c.stock_code)) btrim(c.stock_code) as stock_code,
                 lower(regexp_replace(btrim(c.supplier_name), '\\s+', ' ', 'g')) as supplier
            from canonical_stock_count c
           where %s and c.stocktake_id in (?, ?) and c.supplier_name is not null
           order by btrim(c.stock_code), c.stocktake_id desc
        )
        select l.*, coalesce(gi.gl_code, gs.gl_code) as gl_code
          from canonical_stock_variance_line l
          left join suppliers s on s.stock_code = l.stock_code
          left join canonical_gl_code gi
            on gi.subject_kind = 'STOCK_ITEM' and %s and gi.subject_key = l.stock_code
          left join canonical_gl_code gs
            on gs.subject_kind = 'SUPPLIER' and %s and gs.subject_key = s.supplier
         where l.report_id = ?
         order by l.stock_supplier_id
        """
            .formatted(current.formatted("c"), current.formatted("gi"), current.formatted("gs")),
        (rs, n) ->
            new Line(
                key(rs.getString("gl_code"), rs.getString("category")),
                rs.getString("stock_code"),
                rs.getString("description"),
                rs.getString("category"),
                rs.getBigDecimal("unit_cost"),
                rs.getBigDecimal("opening_count"),
                rs.getBigDecimal("closing_count"),
                rs.getBigDecimal("sold"),
                rs.getBigDecimal("variance_amount")),
        interval.openingStocktakeId(),
        interval.closingStocktakeId(),
        report);
  }

  private static GroupKey key(String glCode, String category) {
    if (ActualCogsQuery.FOOD_GL.equals(glCode)) return GroupKey.FOOD;
    if (!ActualCogsQuery.BEV_GL.equals(glCode)) return GroupKey.OTHER;
    return category != null && category.toLowerCase(Locale.ROOT).endsWith("kegs")
        ? GroupKey.KEGS
        : GroupKey.BEV;
  }
}
