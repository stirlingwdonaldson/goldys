package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.goldys.platform.support.PostgresContainerConfiguration;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class PaymentImportIssuesIntegrationTest {
  @Autowired PaymentImportIssues issues;
  @Autowired IngestionService ingestion;
  @Autowired JdbcTemplate jdbc;
  @Autowired PlatformTransactionManager transactions;
  private static final LocalDate DAY = LocalDate.of(2026, 11, 12);

  @BeforeEach
  @AfterEach
  void clean() {
    jdbc.update("truncate ingestion_payment_resolution, ingestion_payment_rejection");
    jdbc.update(
        """
        insert into ingestion_stage
          (id, ingestion_run_id, source_system, dataset, stage, outcome, occurred_at)
        select gen_random_uuid(), raw.ingestion_run_id, 'LIGHTSPEED', 'lightspeed-payments',
               'CANONICALIZED', 'SUCCESS', now()
        from raw_record raw
        where raw.fetcher_identity = 'lightspeed-payments'
          and not exists (select 1 from ingestion_stage s
                          where s.ingestion_run_id = raw.ingestion_run_id
                            and s.stage = 'CANONICALIZED' and s.outcome = 'SUCCESS')
        """);
  }

  @Test
  void duplicateDeliverySharesHoldAndOnlyLinkedCorrectionClearsIt() {
    UUID original = raw("same report", "lightspeed-payments");
    UUID duplicate = raw("same report", "lightspeed-payments");
    var rejects = List.of(new PaymentImportIssues.RowRejection(2, "MISSING_SALE_NUMBER", DAY));
    issues.recordRejections(original, rejects);
    issues.recordRejections(duplicate, rejects);
    raw("unrelated valid report", "lightspeed-payments");
    assertThat(issues.coverage(DAY, DAY).unresolvedRows()).isEqualTo(1);
    assertThat(issues.coverage(DAY, DAY).days())
        .containsExactly(new PaymentImportIssues.DateCount(DAY, 1));
    assertThat(issues.coverage(DAY.plusDays(1), DAY.plusDays(1)).unresolvedRows()).isZero();
    assertThat(issues.coverageAll().unresolvedRows()).isEqualTo(1);
    UUID correction = raw("corrected report", "lightspeed-payments-correction");
    new TransactionTemplate(transactions)
        .executeWithoutResult(s -> issues.resolve(duplicate, correction));
    assertThat(issues.coverage(DAY, DAY).unresolvedRows()).isZero();
    assertThat(issues.unresolvedRows(original)).isEmpty();
    assertThat(jdbc.queryForObject("select count(*) from ingestion_payment_rejection", Long.class))
        .isEqualTo(1);

    UUID correctionAgain = raw("corrected report", "lightspeed-payments-correction");
    new TransactionTemplate(transactions)
        .executeWithoutResult(s -> issues.resolve(original, correctionAgain));
    UUID different = raw("different correction", "lightspeed-payments-correction");
    assertThatThrownBy(
            () ->
                new TransactionTemplate(transactions)
                    .executeWithoutResult(s -> issues.resolve(original, different)))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void undatedFailureQualifiesEveryRangeAndFailedCorrectionRetainsHold() {
    UUID original = raw("undated report", "lightspeed-payments");
    issues.recordRejections(
        original,
        List.of(new PaymentImportIssues.RowRejection(0, "PUBLICATION_INTERRUPTED", null)));
    var coverage = issues.coverage(DAY.plusYears(1), DAY.plusYears(1));
    assertThat(coverage.hasUndatedRows()).isTrue();
    assertThat(coverage.affectedDates()).isEmpty();
    assertThat(coverage.undatedRows()).isEqualTo(1);
    UUID correction = raw("retry report", "lightspeed-payments-correction");
    new TransactionTemplate(transactions)
        .executeWithoutResult(
            s -> {
              issues.resolve(original, correction);
              s.setRollbackOnly();
            });
    assertThat(issues.coverage(DAY, DAY).unresolvedRows()).isEqualTo(1);
    assertThat(issues.outstanding(10))
        .containsExactly(new PaymentImportIssues.HeldReport(original, 1));
  }

  @Test
  void cannotResolveUnquarantinedOrWrongSourceRecords() {
    UUID original = raw("no hold", "lightspeed-payments");
    UUID correction = raw("new report", "lightspeed-payments-correction");
    assertThatThrownBy(
            () ->
                new TransactionTemplate(transactions)
                    .executeWithoutResult(s -> issues.resolve(original, correction)))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(
            () ->
                issues.recordRejections(
                    correction,
                    List.of(new PaymentImportIssues.RowRejection(2, "MISSING_DATE", null))))
        .isInstanceOf(IllegalArgumentException.class);
  }

  private UUID raw(String text, String fetcher) {
    UUID id =
        ingestion.ingestPush(
            "LIGHTSPEED",
            fetcher,
            FetchMethod.FILE_EXPORT,
            "application/json",
            text.getBytes(StandardCharsets.UTF_8),
            "UTF-8",
            fetcher);
    if (fetcher.equals("lightspeed-payments"))
      ingestion.recordProcessingStage(
          id, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS);
    return id;
  }

  @Test
  void pendingPublicationIsKeyedByReportBytes() {
    UUID unpublished = pendingRaw(paymentReport("never published"));
    UUID duplicate = pendingRaw(paymentReport("never published"));
    UUID published = pendingRaw(paymentReport("published elsewhere"));
    raw(paymentReport("published elsewhere"), "lightspeed-payments");

    assertThat(issues.outstanding(10))
        .containsExactly(new PaymentImportIssues.HeldReport(unpublished, 1));
    assertThat(issues.unresolvedRows(duplicate))
        .containsExactly(
            new PaymentImportIssues.RowRejection(0, "PAYMENT_PUBLICATION_PENDING", null));
    assertThat(issues.unresolvedRows(published)).isEmpty();
    assertThat(issues.coverageAll().unresolvedRows()).isEqualTo(1);

    UUID correction = raw("retried bytes", "lightspeed-payments-correction");
    new TransactionTemplate(transactions)
        .executeWithoutResult(s -> issues.resolve(duplicate, correction));
    assertThat(issues.coverageAll().unresolvedRows()).isZero();
  }

  @Test
  void misroutedDeletedOrdersReportIsNotAPaymentHold() {
    pendingRaw(
        "{\"attachment\":{\"data\":\"Deleted Orders Order Opened Date,Sales Data Sale Number\\n\"}}");

    assertThat(issues.coverageAll().unresolvedRows()).isZero();
  }

  @Test
  void datedPublicationFailureQualifiesOnlyItsDates() {
    UUID failed = pendingRaw(paymentReport("publication failed"));
    issues.recordRejections(
        failed,
        List.of(new PaymentImportIssues.RowRejection(2, "PAYMENT_PUBLICATION_FAILED", DAY)));

    var other = issues.coverage(DAY.plusDays(3), DAY.plusDays(3));
    assertThat(other.unresolvedRows()).isZero();
    assertThat(other.hasUndatedRows()).isFalse();
    assertThat(issues.coverage(DAY, DAY).affectedDates()).containsExactly(DAY);
  }

  private static String paymentReport(String marker) {
    return "{\"attachment\":{\"data\":\"Payments Sale Number,Payment Data Created Date\\n"
        + marker
        + "\"}}";
  }

  private UUID pendingRaw(String text) {
    return ingestion.ingestPush(
        "LIGHTSPEED",
        "lightspeed-payments",
        FetchMethod.FILE_EXPORT,
        "application/json",
        text.getBytes(StandardCharsets.UTF_8),
        "UTF-8",
        "lightspeed-payments");
  }
}
