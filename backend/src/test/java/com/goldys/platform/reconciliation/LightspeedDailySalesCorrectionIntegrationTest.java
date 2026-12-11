package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.goldys.platform.canonical.CanonicalDailySalesIngest;
import com.goldys.platform.canonical.DailySalesInput;
import com.goldys.platform.canonical.LightspeedDailySalesCorrection;
import com.goldys.platform.canonical.SaleItemRecorded;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class LightspeedDailySalesCorrectionIntegrationTest {
  private static final LocalDate OCT_21 = LocalDate.of(2026, 10, 21);
  private static final LocalDate OCT_22 = LocalDate.of(2026, 10, 22);
  private static final LocalDate OCT_23 = LocalDate.of(2026, 10, 23);
  private static final LocalDate OCT_24 = LocalDate.of(2026, 10, 24);
  private static final String LEGACY_CSV =
      ",Reconciliation Date,Reconciliation End Date,Reconciliation Start Date,Total Inc Tax\n"
          + "1,2026-10-22,2026-10-22,2026-10-21,21766.75\n";

  @Autowired JdbcTemplate jdbc;
  @Autowired CanonicalDailySalesIngest ingest;
  @Autowired LightspeedDailySalesCorrection correction;
  @Autowired DailySalesProjector projector;
  @Autowired ResolvedDailySalesRepository resolved;
  @Autowired ResolutionRuleRepository rules;
  @Autowired DailySalesProjectionListener listener;
  @Autowired ApplicationEventPublisher events;
  @Autowired TransactionTemplate transactions;

  @BeforeEach
  void clean() {
    jdbc.update("truncate table resolved_daily_sales");
    jdbc.update("truncate table reconciliation_exception");
    jdbc.update("truncate table canonical_daily_sales cascade");
    jdbc.update("truncate table canonical_payment cascade");
    jdbc.update("truncate table canonical_sale_item cascade");
    jdbc.update("delete from resolution_rule");
    rules.save(
        ResolutionRule.create(
            "daily_sales",
            "daily_sales",
            "priority",
            null,
            List.of("LIGHTSPEED", "LIGHTSPEED_PAYMENTS", "CTB"),
            "owner-decision-2026-12-11",
            Instant.now(),
            new BigDecimal("50"),
            new BigDecimal("1")));
  }

  @Test
  void retractsLegacyHeadlineAndDerivesLightspeedFromPaymentsWithoutCashOut() {
    UUID legacyRaw = raw(LEGACY_CSV);
    UUID currentRaw = raw("Sales Data Sale Closed Date,Total Inc Tax\n2026-10-23,500\n");
    ingest.record(input("LIGHTSPEED", OCT_22, "21460.50", legacyRaw));
    ingest.record(input("CTB", OCT_22, "13300.00", raw("ctb")));
    ingest.record(input("LIGHTSPEED", OCT_23, "500.00", currentRaw));
    ingest.record(input("CTB", OCT_24, "800.00", raw("ctb")));
    ingest.record(input("LIGHTSPEED", OCT_21, "900.00", raw(LEGACY_CSV, "lightspeed-all-sales")));
    UUID paymentRaw = raw("payments");
    payment(OCT_22, "13000.00", paymentRaw);
    payment(OCT_22, "357.41", paymentRaw);
    payment(OCT_23, "499.00", paymentRaw);
    saleItem(OCT_22, "CASH OUT", "20.00", paymentRaw);
    saleItem(OCT_22, "RAFFLE TIX", "10.00", paymentRaw);
    saleItem(OCT_22, "X- FUNCTIONS", "300.00", paymentRaw);
    projector.recomputeAll();
    assertThat(resolved.findById(OCT_22).orElseThrow().totalSales())
        .isEqualByComparingTo("21440.50");

    var plan = correction.plan(OCT_21, OCT_24);
    assertThat(plan.retractions())
        .singleElement()
        .satisfies(r -> assertThat(r.tradingDate()).isEqualTo(OCT_22));
    assertThat(plan.derivations())
        .singleElement()
        .satisfies(d -> assertThat(d.totalSales()).isEqualByComparingTo("13357.41"));
    assertThat(plan.datesWithoutLightspeed()).containsExactly(OCT_24);

    correction.apply(OCT_21, OCT_24);

    var oct22 = resolved.findById(OCT_22).orElseThrow();
    assertThat(oct22.authoritativeSource()).isEqualTo("LIGHTSPEED_PAYMENTS");
    assertThat(oct22.totalSales()).isEqualByComparingTo("13337.41");
    assertThat(oct22.hasConflict()).isFalse();
    assertThat(resolved.findById(OCT_23).orElseThrow().authoritativeSource())
        .isEqualTo("LIGHTSPEED");
    assertThat(resolved.findById(OCT_24).orElseThrow().authoritativeSource()).isEqualTo("CTB");
    assertThat(resolved.findById(OCT_21).orElseThrow().totalSales()).isEqualByComparingTo("900.00");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_daily_sales where raw_record_id = ? and superseded_at is not null",
                Integer.class,
                legacyRaw))
        .isEqualTo(1);

    transactions.executeWithoutResult(
        status -> {
          saleItem(OCT_22, "Cash Out ", "7.00", paymentRaw);
          events.publishEvent(new SaleItemRecorded(OCT_22));
          CompletableFuture.runAsync(listener::flushSaleItemDates).join();
          assertThat(resolved.findById(OCT_22).orElseThrow().totalSales())
              .isEqualByComparingTo("13337.41");
        });
    listener.flushSaleItemDates();
    assertThat(resolved.findById(OCT_22).orElseThrow().totalSales())
        .isEqualByComparingTo("13330.41");

    var again = correction.plan(OCT_21, OCT_24);
    assertThat(again.retractions()).isEmpty();
    assertThat(again.derivations()).isEmpty();
    assertThat(again.unchangedDerivations()).isEqualTo(1);
  }

  @Test
  void refusesRangesThatIncludeToday() {
    assertThatThrownBy(() -> correction.plan(OCT_21, LocalDate.now().plusDays(2)))
        .isInstanceOf(IllegalArgumentException.class);
  }

  private DailySalesInput input(String source, LocalDate date, String total, UUID raw) {
    return new DailySalesInput(
        source, date, new BigDecimal(total), BigDecimal.ZERO, new BigDecimal(total), raw);
  }

  private void payment(LocalDate date, String amount, UUID raw) {
    jdbc.update(
        """
        insert into canonical_payment (id, logical_entity_id, source_system, source_record_ref,
          raw_record_id, trading_date, sale_number, amount, tip, tendered, surcharge,
          payment_count, tip_count, reconciled, valid_from, recorded_at)
        values (gen_random_uuid(), gen_random_uuid(), 'LIGHTSPEED', gen_random_uuid()::text,
          ?, ?, 'SP-1', ?, 0, 0, 0, 1, 0, true, now(), now())
        """,
        raw,
        date,
        new BigDecimal(amount));
  }

  private void saleItem(LocalDate date, String category, String amount, UUID raw) {
    jdbc.update(
        """
        insert into canonical_sale_item (id, logical_entity_id, source_system, source_record_ref,
          raw_record_id, valid_from, recorded_at, trading_date, item_name, category_name, amount,
          total_tax)
        values (gen_random_uuid(), gen_random_uuid(), 'LIGHTSPEED', gen_random_uuid()::text,
          ?, now(), now(), ?, ?, ?, ?, 0)
        """,
        raw,
        date,
        category,
        category,
        new BigDecimal(amount));
  }

  private UUID raw(String body) {
    return raw(body, "lightspeed-insights");
  }

  private UUID raw(String body, String fetcher) {
    UUID runId = UUID.randomUUID();
    UUID recordId = UUID.randomUUID();
    byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
    jdbc.update(
        "insert into ingestion_run (id, source_system, connector_name, status, started_at, fetched_count, persisted_count) "
            + "values (?, 'LIGHTSPEED', 'test', 'SUCCESS', now(), 1, 1)",
        runId);
    jdbc.update(
        "insert into raw_record (id, ingestion_run_id, source_system, fetch_method, content_type, payload_bytes, payload_sha256, payload_byte_length, fetcher_identity, fetched_at) "
            + "values (?, ?, 'LIGHTSPEED', 'FILE_EXPORT', 'text/csv', ?, ?, ?, ?, now())",
        recordId,
        runId,
        bytes,
        "0".repeat(64),
        bytes.length,
        fetcher);
    return recordId;
  }
}
