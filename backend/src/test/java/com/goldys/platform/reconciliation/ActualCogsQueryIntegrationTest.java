package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.goldys.platform.canonical.CanonicalPlatformFigureIngest;
import com.goldys.platform.canonical.PlatformFigureInput;
import com.goldys.platform.semantic.ActualCogsQuery;
import com.goldys.platform.semantic.ActualCogsQuery.Week;
import com.goldys.platform.semantic.InventoryMetricsQuery;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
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
  @MockitoBean InventoryMetricsQuery inventory;
  UUID raw;

  @BeforeEach
  void clean() {
    jdbc.update(
        "truncate table canonical_platform_figure, canonical_invoice_line, canonical_invoice,"
            + " canonical_stock_count, canonical_stocktake cascade");
    raw = raw();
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
    assertThat(closed.ctbCogs()).isEqualByComparingTo("760");
    assertThat(closed.ctbDifference()).isEqualByComparingTo("-60");

    Week late = weeks.get(2);
    assertThat(late.opening().stocktakeId()).isEqualTo(49);
    assertThat(late.closing()).isNull();
    assertThat(late.cogs()).isNull();
    assertThat(late.missingReason())
        .isEqualTo("No stocktake from Mon 22 Dec to Wed 24 Dec to close the week");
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
    assertThat(unrecorded.missingReason()).contains("No usable stocktake to open the week");
    assertThat(query.weeks(WEEK3, WEEK3).getFirst().missingReason())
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
            "No usable stocktake to close the week: stocktake 41 on Wed 24 Dec is $1,280,"
                + " under half the usual $42,725");

    jdbc.update("delete from canonical_stocktake where stocktake_id = 28");
    assertThat(query.weeks(WEEK1, WEEK1).getFirst().missingReason())
        .isEqualTo(
            "No usable stocktake to close the week: stocktake 27 on Mon 8 Dec is for Goldy's - CTB");
  }

  private void stocktake(int id, LocalDate date, String value, boolean partial) {
    stocktake(id, date, value, partial, ActualCogsQuery.STOCKTAKE_OUTLET);
  }

  private void stocktake(int id, LocalDate date, String value, boolean partial, String outlet) {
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
    jdbc.update(
        "insert into canonical_invoice (id, logical_entity_id, source_system, source_record_ref, raw_record_id, supplier_name, invoice_number, invoice_date, total_amount, amount_ex_tax, valid_from, recorded_at) values (gen_random_uuid(), gen_random_uuid(), 'CTB', ?, ?, 'S', ?, ?, ?::numeric, ?::numeric, now(), now())",
        number,
        raw,
        number,
        date,
        total,
        exTax);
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
