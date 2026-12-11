package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.canonical.CanonicalPaymentIngest;
import com.goldys.platform.canonical.CanonicalSaleItemIngest;
import com.goldys.platform.canonical.PaymentInput;
import com.goldys.platform.canonical.SaleItemInput;
import com.goldys.platform.semantic.PaymentMetricsQuery;
import com.goldys.platform.semantic.PaymentMix;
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
class PaymentProjectorIntegrationTest {

  @Autowired JdbcTemplate jdbc;
  @Autowired CanonicalPaymentIngest ingest;
  @Autowired CanonicalSaleItemIngest saleItems;
  @Autowired PaymentProjectionListener projections;
  @Autowired PaymentMetricsQuery query;

  @BeforeEach
  void clean() {
    jdbc.update("truncate table canonical_payment");
    jdbc.update("truncate table resolved_payment_day");
  }

  @Test
  void prepaidPaymentIsReportedOnTheDayItsSaleClosed() {
    LocalDate closed = LocalDate.of(2026, 11, 14);
    LocalDate created = LocalDate.of(2026, 11, 15);
    String sale = "SP-29 " + UUID.randomUUID();
    recordLine(closed, sale);
    recordPayment(created, sale, "Prepaid Functions", "2600", "0", 1);
    recordPayment(created, "SP-30", "Cash", "40", "0", 1);

    projections.flushPendingDates();

    assertThat(query.dailyMix(closed, closed))
        .singleElement()
        .satisfies(
            m -> {
              assertThat(m.paymentTypeName()).isEqualTo("Prepaid Functions");
              assertThat(m.amount()).isEqualByComparingTo("2600");
              assertThat(m.count()).isEqualTo(1);
            });
    assertThat(query.dailyMix(created, created))
        .singleElement()
        .satisfies(m -> assertThat(m.paymentTypeName()).isEqualTo("Cash"));
  }

  @Test
  void prepaidPaymentStaysOnItsCreatedDayWithoutUnambiguousCloseEvidence() {
    LocalDate created = LocalDate.of(2026, 11, 15);
    String sale = "SP-31 " + UUID.randomUUID();
    recordLine(LocalDate.of(2026, 11, 13), sale);
    recordLine(LocalDate.of(2026, 11, 14), sale);
    recordPayment(created, sale, "Prepaid Functions", "500", "0", 1);
    recordPayment(created, "SP-32", "Deposit", "100", "0", 1);

    projections.flushPendingDates();

    assertThat(query.dailyMix(created, created))
        .extracting(PaymentMix::paymentTypeName)
        .containsExactlyInAnyOrder("Prepaid Functions", "Deposit");
  }

  @Test
  void linkedDatesFollowEveryMovedPaymentInTheChain() {
    LocalDate d1 = LocalDate.of(2026, 9, 1);
    LocalDate d2 = LocalDate.of(2026, 9, 2);
    LocalDate d3 = LocalDate.of(2026, 9, 3);
    var moved =
        List.of(
            new PrepaidPaymentDates.Moved(
                d2, d1, "Prepaid Functions", BigDecimal.ONE, BigDecimal.ZERO, 1),
            new PrepaidPaymentDates.Moved(
                d3, d2, "Prepaid Functions", BigDecimal.ONE, BigDecimal.ZERO, 1));

    assertThat(PaymentProjector.linkedDates(java.util.Set.of(d3), moved))
        .containsExactlyInAnyOrder(d1, d2, d3);
  }

  @Test
  void aggregatesAmountsAndCountsPerDayAndType() {
    LocalDate date = LocalDate.of(2026, 9, 20);
    recordPayment(date, "SP-1", "Tyro", "222", "0", 4);
    recordPayment(date, "SP-2", "Tyro", "37", "1", 1);
    recordPayment(date, "SP-3", "Cash", "50", "0", 1);

    projections.flushPendingDates();

    List<PaymentMix> mix = query.dailyMix(date, date);
    assertThat(mix).hasSize(2);

    PaymentMix tyro =
        mix.stream().filter(m -> m.paymentTypeName().equals("Tyro")).findFirst().get();
    assertThat(tyro.amount()).isEqualByComparingTo("259");
    assertThat(tyro.tip()).isEqualByComparingTo("1");
    assertThat(tyro.count()).isEqualTo(5);
    assertThat(tyro.hasConflict()).isFalse();

    PaymentMix cash =
        mix.stream().filter(m -> m.paymentTypeName().equals("Cash")).findFirst().get();
    assertThat(cash.amount()).isEqualByComparingTo("50");
    assertThat(cash.count()).isEqualTo(1);
  }

  private void recordPayment(
      LocalDate date, String sale, String type, String amount, String tip, int count) {
    ingest.record(
        new PaymentInput(
            "LIGHTSPEED",
            date,
            sale,
            type,
            type,
            "4",
            null,
            null,
            new BigDecimal(amount),
            new BigDecimal(tip),
            new BigDecimal(amount),
            BigDecimal.ZERO,
            count,
            0,
            "Reconciled",
            null,
            null,
            null,
            null,
            "96181",
            null,
            rawRecord()));
  }

  private void recordLine(LocalDate closed, String sale) {
    saleItems.record(
        new SaleItemInput(
            "LIGHTSPEED",
            "prepaid-line-" + UUID.randomUUID(),
            closed,
            sale,
            "Function package",
            null,
            null,
            "X- FUNCTIONS",
            BigDecimal.ONE,
            BigDecimal.TEN,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            rawRecord(),
            null,
            96181L));
  }

  private UUID rawRecord() {
    UUID runId = UUID.randomUUID();
    UUID recordId = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run (id, source_system, connector_name, status, started_at, fetched_count, persisted_count) "
            + "values (?, 'LIGHTSPEED', 'test', 'SUCCESS', now(), 1, 1)",
        runId);
    jdbc.update(
        "insert into raw_record (id, ingestion_run_id, source_system, fetch_method, content_type, payload_bytes, payload_sha256, payload_byte_length, fetcher_identity, fetched_at) "
            + "values (?, ?, 'LIGHTSPEED', 'FILE_EXPORT', 'application/json', ?, ?, ?, 'test', now())",
        recordId,
        runId,
        new byte[] {1},
        "0".repeat(64),
        1);
    return recordId;
  }
}
