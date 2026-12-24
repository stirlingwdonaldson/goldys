package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.canonical.CanonicalStockCountIngest;
import com.goldys.platform.canonical.CanonicalStockVarianceIngest;
import com.goldys.platform.canonical.CanonicalStocktakeIngest;
import com.goldys.platform.canonical.StockCountInput;
import com.goldys.platform.canonical.StockVarianceInput;
import com.goldys.platform.canonical.StocktakeInput;
import com.goldys.platform.semantic.ActualCogsQuery;
import com.goldys.platform.semantic.StockVarianceQuery;
import com.goldys.platform.semantic.StockVarianceQuery.Group;
import com.goldys.platform.semantic.StockVarianceQuery.GroupKey;
import com.goldys.platform.semantic.StockVarianceQuery.Period;
import com.goldys.platform.semantic.StocktakeIntervalsQuery;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class StockVarianceQueryIntegrationTest {
  private static final LocalDate FIRST = LocalDate.of(2026, 12, 1);
  private static final LocalDate SECOND = FIRST.plusWeeks(1);

  @Autowired JdbcTemplate jdbc;
  @Autowired CanonicalStocktakeIngest stocktakes;
  @Autowired CanonicalStockCountIngest counts;
  @Autowired CanonicalStockVarianceIngest reports;
  @Autowired StockVarianceQuery query;
  @Autowired StocktakeIntervalsQuery intervals;

  @BeforeEach
  void seed() {
    jdbc.update(
        "truncate table inventory_observation_receipt, canonical_stock_count, canonical_stocktake,"
            + " canonical_gl_code, canonical_stock_variance_report cascade");
    stocktake(1, FIRST, "1000", ActualCogsQuery.STOCKTAKE_OUTLET);
    stocktake(2, SECOND, "1000", ActualCogsQuery.STOCKTAKE_OUTLET);
    gl("SUPPLIER", "bar supplier", "502");
    gl("STOCK_ITEM", "C20", "500");
    gl("STOCK_ITEM", "C21", "500");
    gl("STOCK_ITEM", "C22", "500");
  }

  @Test
  void splitsFoodBevAndKegsAndLeavesUncountedItemsOut() {
    record(
        line(1, "C1", "Kegs", "4", "0", "4", "2"),
        line(2, "C2", "Spirits", "5", "3", "2", "1"),
        line(3, "C3", "Wine", "2", "1", "0", "3"),
        line(4, "C4", "Wine", "0", "2", "-2", "0"),
        line(20, "C20", "Meat", "1", "1", "0", "2"),
        line(21, "C21", "Meat", "0", "5", "-5", "0"),
        line(22, "C22", "Meat", "0", "5", "-5", "0"),
        line(30, "C30", "General", "1", "0", "1", "1"));

    Period period = only();

    assertThat(period.openingStocktakeId()).isEqualTo(1);
    assertThat(period.closingStocktakeId()).isEqualTo(2);
    assertThat(period.missingReason()).isNull();
    assertThat(period.recordedAt()).isNotNull();

    Group kegs = group(period, GroupKey.KEGS);
    assertThat(kegs.variance()).isEqualByComparingTo("-20");
    assertThat(kegs.itemsWithoutSales()).isEqualTo(1);
    assertThat(kegs.varianceWithoutSales()).isEqualByComparingTo("-20");

    Group bev = group(period, GroupKey.BEV);
    assertThat(bev.variance()).isEqualByComparingTo("20");
    assertThat(bev.under()).isEqualByComparingTo("-10");
    assertThat(bev.over()).isEqualByComparingTo("30");
    assertThat(bev.openingValue()).isEqualByComparingTo("70");
    assertThat(bev.closingValue()).isEqualByComparingTo("40");
    assertThat(bev.itemsCounted()).isEqualTo(2);
    assertThat(bev.itemsNotCounted()).isEqualTo(1);
    assertThat(bev.itemsWithoutSales()).isZero();
    assertThat(bev.largest()).extracting(i -> i.stockCode()).containsExactly("C3", "C2");

    Group food = group(period, GroupKey.FOOD);
    assertThat(food.variance()).isNull();
    assertThat(food.under()).isNull();
    assertThat(food.varianceWithoutSales()).isNull();
    assertThat(food.largest()).isEmpty();
    assertThat(food.missingReason())
        .isEqualTo("Only 1 of 3 items were counted: the kitchen has no current count");

    assertThat(group(period, GroupKey.OTHER).variance()).isEqualByComparingTo("0");
  }

  @Test
  void anItemCountedOnceStaysInTheFigureAndIsReported() {
    record(line(2, "C2", "Spirits", "5", "3", "2", "0"));

    Group bev = group(only(), GroupKey.BEV);

    assertThat(bev.variance()).isEqualByComparingTo("-20");
    assertThat(bev.itemsCountedOnce()).isEqualTo(1);
    assertThat(bev.largest().getFirst().countedOnce()).isTrue();
    assertThat(group(only(), GroupKey.KEGS).missingReason()).isEqualTo("No items were counted");
    assertThat(group(only(), GroupKey.KEGS).variance()).isNull();
  }

  @Test
  void anUnfetchedReportIsMissing() {
    Period period = only();

    assertThat(period.missingReason()).contains("has not been brought in yet");
    assertThat(period.groups()).isEmpty();
  }

  @Test
  void anotherOutletsCountOnTheSameDateMakesTheFigureMissing() {
    record(line(2, "C2", "Spirits", "5", "3", "2", "1"));
    stocktake(9, SECOND, "400", "Kitchen");

    Period period = only();

    assertThat(period.missingReason()).startsWith("Stocktake 9 has the same date");
    assertThat(period.groups()).isEmpty();
  }

  @Test
  void intervalsSkipAnUnusableCount() {
    stocktake(3, SECOND.plusWeeks(1), "300", ActualCogsQuery.STOCKTAKE_OUTLET);
    stocktake(4, SECOND.plusWeeks(2), "1000", ActualCogsQuery.STOCKTAKE_OUTLET);

    assertThat(intervals.usableIntervals(SECOND.plusDays(1), SECOND.plusWeeks(3)))
        .containsExactly(new StocktakeIntervalsQuery.Interval(2, SECOND, 4, SECOND.plusWeeks(2)));
    var found = query.periods(SECOND, SECOND.plusWeeks(2));
    assertThat(found.skippedStocktakes()).singleElement().asString().contains("stocktake 3");
  }

  @Test
  void aRepeatIsIgnoredAndAChangeSupersedes() {
    record(line(2, "C2", "Spirits", "5", "3", "2", "1"));
    record(line(2, "C2", "Spirits", "5.0", "3", "2", "1.00"));
    assertThat(rows("superseded_at is null")).isEqualTo(1);
    assertThat(rows("true")).isEqualTo(1);

    record(line(2, "C2", "Spirits", "5", "3", "2", "4"));

    assertThat(rows("superseded_at is null")).isEqualTo(1);
    assertThat(rows("true")).isEqualTo(2);
    assertThat(group(only(), GroupKey.BEV).variance()).isEqualByComparingTo("20");
    assertThat(jdbc.queryForObject("select count(*) from canonical_stock_variance_line", int.class))
        .isEqualTo(2);
  }

  private int rows(String where) {
    return jdbc.queryForObject(
        "select count(*) from canonical_stock_variance_report where " + where, int.class);
  }

  private Period only() {
    var periods = query.periods(FIRST, SECOND).periods();
    assertThat(periods).hasSize(1);
    return periods.getFirst();
  }

  private static Group group(Period period, GroupKey key) {
    return period.groups().stream().filter(g -> g.key() == key).findFirst().orElseThrow();
  }

  private void record(StockVarianceInput.Line... lines) {
    BigDecimal total =
        List.of(lines).stream()
            .map(StockVarianceInput.Line::varianceAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    reports.record(new StockVarianceInput("CTB", FIRST, SECOND, total, List.of(lines), raw()));
  }

  private static StockVarianceInput.Line line(
      int id,
      String code,
      String category,
      String opening,
      String sold,
      String expected,
      String closing) {
    BigDecimal variance = new BigDecimal(closing).subtract(new BigDecimal(expected));
    return new StockVarianceInput.Line(
        id,
        code,
        "item " + id,
        category,
        "each",
        BigDecimal.TEN,
        new BigDecimal(opening),
        BigDecimal.ZERO,
        new BigDecimal(sold),
        new BigDecimal(expected),
        new BigDecimal(closing),
        variance,
        variance.multiply(BigDecimal.TEN));
  }

  private void stocktake(int id, LocalDate date, String value, String outlet) {
    UUID raw = raw();
    stocktakes.record(
        new StocktakeInput(
            "CTB", id, date, "Week", outlet, new BigDecimal(value), false, false, raw));
    for (int line = 1; line <= 5; line++) {
      BigDecimal cost = new BigDecimal(value).divide(BigDecimal.TEN);
      counts.record(
          new StockCountInput(
              "CTB",
              id,
              line,
              date,
              "item " + line,
              BigDecimal.TWO,
              line,
              "C" + line,
              "each",
              cost,
              cost.multiply(BigDecimal.TWO),
              "Bar  Supplier",
              "Bar",
              null,
              raw));
    }
  }

  private void gl(String kind, String key, String code) {
    jdbc.update(
        "insert into canonical_gl_code (id, logical_entity_id, source_system, source_record_ref, raw_record_id, subject_kind, subject_key, gl_code, valid_from, recorded_at) values (gen_random_uuid(), gen_random_uuid(), 'CTB', ?, ?, ?, ?, ?, now(), now())",
        kind + ":" + key,
        raw(),
        kind,
        key,
        code);
  }

  private UUID raw() {
    UUID run = UUID.randomUUID(), raw = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,'CTB','test','SUCCESS',now(),1,1)",
        run);
    jdbc.update(
        "insert into raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,fetcher_identity,fetched_at) values (?,?,'CTB','API','application/json',?, ?,1,'test',clock_timestamp())",
        raw,
        run,
        new byte[] {1},
        "0".repeat(64));
    return raw;
  }
}
