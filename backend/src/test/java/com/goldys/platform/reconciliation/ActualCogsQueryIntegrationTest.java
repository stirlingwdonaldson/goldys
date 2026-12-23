package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.goldys.platform.canonical.CanonicalPlatformFigureIngest;
import com.goldys.platform.canonical.PlatformFigureInput;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.semantic.ActualCogsQuery;
import com.goldys.platform.semantic.ActualCogsQuery.Status;
import com.goldys.platform.semantic.ActualCogsQuery.Week;
import com.goldys.platform.semantic.InventoryMetricsQuery;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class ActualCogsQueryIntegrationTest {
  static final LocalDate WEEK1 = LocalDate.of(2025, 12, 1);
  static final LocalDate WEEK2 = WEEK1.plusWeeks(1);
  static final LocalDate WEEK3 = WEEK1.plusWeeks(2);

  @Autowired JdbcTemplate jdbc;
  @Autowired CanonicalPlatformFigureIngest figures;
  @Autowired ActualCogsQuery query;
  @Autowired VenueClock clock;
  @MockitoBean InventoryMetricsQuery inventory;
  UUID raw;

  @BeforeEach
  void clean() {
    jdbc.update(
        "truncate table canonical_platform_figure, canonical_invoice_line, canonical_invoice,"
            + " canonical_stock_count, canonical_stocktake, canonical_gl_code cascade");
    raw = raw();
    gl("SUPPLIER", "s", "502");
    when(inventory.purchasesRecordedThrough()).thenReturn(Optional.of(WEEK3.plusDays(10)));
  }

  @Test
  void closesAWeekOnTheNextValuedStocktakeAndLeavesALateOneMissing() {
    stocktake(44, WEEK1.plusDays(1), "1000.00", false);
    stocktake(47, WEEK2, "0.00", false);
    stocktake(48, WEEK2.plusDays(1), "1200.00", false);
    stocktake(49, WEEK3.plusDays(1), "1100.00", false);
    stocktake(50, WEEK3.plusDays(10), "1300.00", false);
    invoice("A", WEEK2.plusDays(2), "550.00", "500.00");
    invoice("B", WEEK2.plusDays(6), "110.00", "100.00");
    invoice("C", WEEK3, "999.00", "900.00");
    figures.recordAll(
        List.of(
            new PlatformFigureInput(
                "CTB_PORTAL",
                "food-pl",
                "cogs",
                "DTP",
                "PERIOD",
                WEEK2,
                WEEK2.plusDays(6),
                new BigDecimal("760.000000"),
                "AUD",
                "UNKNOWN",
                Instant.now(),
                raw)));

    List<Week> weeks = query.weeks(WEEK1.plusDays(3), WEEK3.plusDays(6));

    assertThat(weeks).extracting(Week::weekStart).containsExactly(WEEK1, WEEK2, WEEK3);
    Week first = weeks.get(0);
    assertThat(first.opening().stocktakeId()).isEqualTo(44);
    assertThat(first.closing().stocktakeId()).isEqualTo(48);
    assertThat(first.cogs()).isEqualByComparingTo("-200");

    Week closed = weeks.get(1);
    assertThat(closed.opening().stocktakeId()).isEqualTo(48);
    assertThat(closed.closing().stocktakeId()).isEqualTo(49);
    assertThat(closed.purchasesExGst()).isEqualByComparingTo("600");
    assertThat(closed.invoices()).isEqualTo(2);
    assertThat(closed.cogs()).isEqualByComparingTo("700");
    assertThat(closed.missingReason()).isNull();
    assertThat(closed.status()).isEqualTo(Status.CLOSED);
    assertThat(closed.ctbCogs()).isEqualByComparingTo("760");
    assertThat(closed.ctbDifference()).isEqualByComparingTo("-60");

    Week late = weeks.get(2);
    assertThat(late.opening().stocktakeId()).isEqualTo(49);
    assertThat(late.closing()).isNull();
    assertThat(late.cogs()).isNull();
    assertThat(late.missingReason())
        .isEqualTo("No stocktake from Mon 22 Dec to Wed 24 Dec to close the week");
    assertThat(late.status()).isEqualTo(Status.NO_COUNT);
  }

  @Test
  void anEmptyOrPartialStocktakeNeverClosesAWeekAndUnrecordedPurchasesStayMissing() {
    stocktake(44, WEEK1.plusDays(1), "1000.00", false);
    stocktake(45, WEEK2, "0.00", false);
    stocktake(46, WEEK2.plusDays(1), "1500.00", true);
    stocktake(48, WEEK2.plusDays(2), "1200.00", false);
    stocktake(49, WEEK3.plusDays(1), "1100.00", false);
    stocktake(51, WEEK3.plusDays(8), "900.00", false);
    invoice("A", WEEK1, "550.00", "500.00");

    List<Week> weeks = query.weeks(WEEK1, WEEK1);

    assertThat(weeks).hasSize(1);
    assertThat(weeks.getFirst().closing().stocktakeId()).isEqualTo(48);
    assertThat(weeks.getFirst().cogs()).isEqualByComparingTo("300");

    jdbc.update("delete from canonical_stocktake where stocktake_id = 48");
    Week unclosed = query.weeks(WEEK1, WEEK1).getFirst();
    assertThat(unclosed.cogs()).isNull();
    assertThat(unclosed.missingReason())
        .contains("stocktake 45 on Mon 8 Dec has no stock value")
        .contains("stocktake 46 on Tue 9 Dec is partial");

    when(inventory.purchasesRecordedThrough()).thenReturn(Optional.of(WEEK2.plusDays(5)));
    Week unrecorded = query.weeks(WEEK2, WEEK2).getFirst();
    assertThat(unrecorded.purchasesExGst()).isNull();
    assertThat(unrecorded.missingReason())
        .contains("No full stocktake from Mon 8 Dec to Wed 10 Dec to open the week");
    Week uninvoiced = query.weeks(WEEK3, WEEK3).getFirst();
    assertThat(uninvoiced.status()).isEqualTo(Status.INCOMPLETE);
    assertThat(uninvoiced.missingReason())
        .isEqualTo("Invoices are recorded only through Sat 13 Dec");
  }

  @Test
  void onlyAFullCountOfTheVenueOutletOpensOrClosesAWeek() {
    LocalDate week4 = WEEK3.plusWeeks(1);
    stocktake(26, WEEK1, "45000.00", false);
    stocktake(27, WEEK2, "1356.22", false, "Goldy's - CTB");
    stocktake(28, WEEK2, "42725.01", false);
    stocktake(35, WEEK3, "60857.59", false, null);
    stocktake(36, WEEK3, "40438.88", false);
    stocktake(41, week4.plusDays(2), "1279.74", false);

    List<Week> weeks = query.weeks(WEEK1, WEEK3);

    assertThat(weeks.get(0).closing().stocktakeId()).isEqualTo(28);
    assertThat(weeks.get(1).opening().stocktakeId()).isEqualTo(28);
    assertThat(weeks.get(1).closing().stocktakeId()).isEqualTo(36);
    assertThat(weeks.get(2).opening().stocktakeId()).isEqualTo(36);
    assertThat(weeks.get(2).cogs()).isNull();
    assertThat(weeks.get(2).missingReason())
        .isEqualTo(
            "No full stocktake from Mon 22 Dec to Wed 24 Dec to close the week: stocktake 41 on Wed 24 Dec is $1,280,"
                + " under half the usual $42,725");

    jdbc.update("delete from canonical_stocktake where stocktake_id = 28");
    assertThat(query.weeks(WEEK1, WEEK1).getFirst().missingReason())
        .isEqualTo(
            "No full stocktake from Mon 8 Dec to Wed 10 Dec to close the week: stocktake 27 on Mon 8 Dec is for Goldy's - CTB");
  }

  @Test
  void aWeekWaitsWhileItsCountIsStillDueEvenOnceAnEmptyCountIsStarted() {
    LocalDate today = clock.today();
    LocalDate closes = today.with(TemporalAdjusters.nextOrSame(DayOfWeek.MONDAY));
    LocalDate week = closes.minusWeeks(1);
    stocktake(70, week, "1000.00", false);
    when(inventory.purchasesRecordedThrough()).thenReturn(Optional.of(closes));

    Week waiting = query.weeks(week, week).getFirst();
    assertThat(waiting.status()).isEqualTo(Status.WAITING_FOR_COUNT);
    assertThat(waiting.missingReason()).startsWith("Waiting for a stocktake from Mon ");

    stocktake(71, closes, "0.00", false);
    Week started = query.weeks(week, week).getFirst();
    assertThat(started.status()).isEqualTo(Status.WAITING_FOR_COUNT);
    assertThat(started.missingReason()).endsWith("has no stock value");
    assertThat(started.cogs()).isNull();

    stocktake(72, closes.plusDays(1), "1100.00", false);
    assertThat(query.weeks(week, week).getFirst().status()).isEqualTo(Status.CLOSED);
  }

  @Test
  void splitsCogsByFoodAndBevGlCodesAndLeavesOtherAccountsOut() {
    gl("STOCK_ITEM", "BEEF", "500");
    gl("STOCK_ITEM", "GIN", "502");
    gl("SUPPLIER", "grange meat co", "500");
    gl("SUPPLIER", "momentum energy", "620");
    stocktake(60, WEEK1.plusDays(1), "1000.00", false, ActualCogsQuery.STOCKTAKE_OUTLET, false);
    count(60, 1, "BEEF", "Grange Meat Co", null, "100");
    count(60, 2, "GIN", "Paramount", null, "800");
    count(60, 3, "RP_1", "Countable Recipes", 1, "100");
    stocktake(61, WEEK2.plusDays(1), "1100.00", false, ActualCogsQuery.STOCKTAKE_OUTLET, false);
    count(61, 1, "BEEF", "Grange Meat Co", null, "200");
    count(61, 2, "GIN", "Paramount", null, "900");
    UUID meat = invoice("M1", WEEK1.plusDays(2), "330.00", "300.00", "Grange Meat Co");
    line(meat, "M1", WEEK1.plusDays(2), "BEEF", "250.00");
    line(meat, "M1", WEEK1.plusDays(2), null, "50.00");
    UUID bar = invoice("B1", WEEK1.plusDays(3), "1100.00", "1000.00", "Paramount");
    line(bar, "B1", WEEK1.plusDays(3), "GIN", "990.00");
    invoice("E1", WEEK1.plusDays(4), "440.00", "400.00", "Momentum Energy");
    invoice("X1", WEEK1.plusDays(4), "110.00", "100.00", "Nobody");

    Week week = query.weeks(WEEK1, WEEK1).getFirst();

    assertThat(week.missingReason()).isNull();
    assertThat(week.opening().food()).isEqualByComparingTo("100");
    assertThat(week.opening().bev()).isEqualByComparingTo("900");
    assertThat(week.food().purchasesExGst()).isEqualByComparingTo("300");
    assertThat(week.food().cogs()).isEqualByComparingTo("200");
    assertThat(week.bev().purchasesExGst()).isEqualByComparingTo("1000");
    assertThat(week.bev().cogs()).isEqualByComparingTo("1000");
    assertThat(week.cogs()).isEqualByComparingTo("1200");
    assertThat(week.purchasesExGst()).isEqualByComparingTo("1300");
    assertThat(week.otherGlPurchasesExGst()).isEqualByComparingTo("400");
    assertThat(week.unclassifiedPurchasesExGst()).isEqualByComparingTo("100");

    jdbc.update("delete from canonical_gl_code");
    assertThat(query.weeks(WEEK1, WEEK1).getFirst().missingReason())
        .isEqualTo("Most of stocktake 60 on Tue 2 Dec has no GL code in CTB");
  }

  @Test
  void aCountMissingLinesOrLeavingOutMuchOfThePreviousCountNeverClosesAWeek() {
    gl("SUPPLIER", "bar", "502");
    String outlet = ActualCogsQuery.STOCKTAKE_OUTLET;
    stocktake(80, WEEK1, "1000.00", false, outlet, false);
    count(80, 1, "GIN", "Bar", null, "860");
    count(80, 2, "KEG", "Bar", null, "140");
    stocktake(81, WEEK2, "900.00", false, outlet, false);
    count(81, 1, "GIN", "Bar", null, "900");
    count(81, 2, "KEG", "Bar", null, "0");
    assertThat(query.weeks(WEEK1, WEEK1).getFirst().closing().stocktakeId()).isEqualTo(81);

    jdbc.update(
        "update canonical_stock_count set line_value = case stock_code when 'KEG' then 150 else 850 end where stocktake_id = 80");
    Week kegless = query.weeks(WEEK1, WEEK1).getFirst();
    assertThat(kegless.cogs()).isNull();
    assertThat(kegless.missingReason())
        .endsWith(
            "stocktake 81 on Mon 8 Dec counts none of 1 item worth $150 in stocktake 80 on Mon 1 Dec");

    stocktake(82, WEEK3.plusDays(1), "900.00", false, outlet, false);
    count(82, 1, "GIN", "Bar", null, "900");
    assertThat(query.weeks(WEEK2, WEEK2).getFirst().closing().stocktakeId()).isEqualTo(82);

    jdbc.update("update canonical_stock_count set line_value = 881 where stocktake_id = 82");
    assertThat(query.weeks(WEEK2, WEEK2).getFirst().closing()).isNull();
    assertThat(query.weeks(WEEK3, WEEK3).getFirst().missingReason())
        .endsWith("stocktake 82 on Tue 16 Dec has lines for only $881 of its $900");
  }

  private void gl(String kind, String key, String code) {
    jdbc.update(
        "insert into canonical_gl_code (id, logical_entity_id, source_system, source_record_ref, raw_record_id, subject_kind, subject_key, gl_code, valid_from, recorded_at) values (gen_random_uuid(), gen_random_uuid(), 'CTB', ?, ?, ?, ?, ?, now(), now())",
        kind + "::" + key,
        raw,
        kind,
        key,
        code);
  }

  private void count(
      int stocktake, int line, String code, String supplier, Integer recipe, String value) {
    jdbc.update(
        "insert into canonical_stock_count (id, logical_entity_id, source_system, source_record_ref, raw_record_id, counted_date, product_name_key, valid_from, recorded_at, stocktake_id, line_id, stock_code, supplier_name, recipe_id, line_value) values (gen_random_uuid(), gen_random_uuid(), 'CTB', ?, ?, current_date, ?, now(), now(), ?, ?, ?, ?, ?, ?::numeric)",
        "st-" + stocktake + "-" + line,
        raw,
        "item " + line,
        stocktake,
        line,
        code,
        supplier,
        recipe,
        value);
  }

  private void line(UUID invoice, String number, LocalDate date, String code, String total) {
    jdbc.update(
        "insert into canonical_invoice_line (id, logical_entity_id, source_system, source_record_ref, raw_record_id, invoice_number, invoice_date, product_name_key, line_total, valid_from, recorded_at, stock_code, invoice_logical_id) values (gen_random_uuid(), gen_random_uuid(), 'CTB', ?, ?, ?, ?, 'x', ?::numeric, now(), now(), ?, ?)",
        number + "-" + code + "-" + total,
        raw,
        number,
        date,
        total,
        code,
        invoice);
  }

  private void stocktake(int id, LocalDate date, String value, boolean partial) {
    stocktake(id, date, value, partial, ActualCogsQuery.STOCKTAKE_OUTLET);
  }

  private void stocktake(int id, LocalDate date, String value, boolean partial, String outlet) {
    stocktake(id, date, value, partial, outlet, true);
  }

  private void stocktake(
      int id, LocalDate date, String value, boolean partial, String outlet, boolean counted) {
    if (counted) count(id, 1, null, "S", null, value);
    jdbc.update(
        "insert into canonical_stocktake (id, logical_entity_id, source_system, source_record_ref, raw_record_id, stocktake_id, stocktake_date, total_stock_value, is_partial, is_locked, outlet_name, valid_from, recorded_at) values (gen_random_uuid(), gen_random_uuid(), 'CTB', ?, ?, ?, ?, ?::numeric, ?, true, ?, now(), now())",
        "st-" + id,
        raw,
        id,
        date,
        value,
        partial,
        outlet);
  }

  private void invoice(String number, LocalDate date, String total, String exTax) {
    invoice(number, date, total, exTax, "S");
  }

  private UUID invoice(String number, LocalDate date, String total, String exTax, String supplier) {
    UUID logical = UUID.randomUUID();
    jdbc.update(
        "insert into canonical_invoice (id, logical_entity_id, source_system, source_record_ref, raw_record_id, supplier_name, invoice_number, invoice_date, total_amount, amount_ex_tax, valid_from, recorded_at) values (gen_random_uuid(), ?, 'CTB', ?, ?, ?, ?, ?, ?::numeric, ?::numeric, now(), now())",
        logical,
        number,
        raw,
        supplier,
        number,
        date,
        total,
        exTax);
    return logical;
  }

  private UUID raw() {
    UUID run = UUID.randomUUID(), id = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,'CTB','test','SUCCESS',now(),1,1)",
        run);
    jdbc.update(
        "insert into raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,fetcher_identity,fetched_at) values (?,?,'CTB','API','application/json',?, ?,1,'test',now())",
        id,
        run,
        new byte[] {1},
        "0".repeat(64));
    return id;
  }
}
