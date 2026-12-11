package com.goldys.platform.connectors.lightspeed;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.PaymentImportIssues;
import com.goldys.platform.ingestion.RawLedgerQuery;
import com.goldys.platform.reconciliation.PaymentProjectionListener;
import com.goldys.platform.semantic.PaymentMetricsQuery;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest(properties = "app.projection.dated-retry-initial-delay=3600000")
@Import(PostgresContainerConfiguration.class)
class LightspeedPaymentValidationIntegrationTest {
  @Autowired LightspeedPaymentIngestService service;
  @Autowired JdbcTemplate jdbc;
  @Autowired RawLedgerQuery ledger;
  @Autowired PaymentProjectionListener projection;
  @Autowired PaymentMetricsQuery metrics;
  @Autowired PaymentImportIssues issues;
  @Autowired LightspeedPaymentRecovery recovery;
  @Autowired IngestionService ingestion;

  @org.springframework.test.context.bean.override.mockito.MockitoSpyBean
  com.goldys.platform.canonical.CanonicalPaymentIngest canonical;

  @Autowired org.springframework.context.ApplicationContext context;
  @Autowired com.goldys.platform.reconciliation.StartupProjectionSeeder startup;

  @BeforeEach
  void clean() {
    jdbc.update("truncate canonical_payment,resolved_payment_day");
    clearIssues();
  }

  @AfterEach
  void clearIssues() {
    jdbc.update("truncate ingestion_payment_resolution,ingestion_payment_rejection");
    jdbc.update(
        """
        insert into ingestion_stage(id,ingestion_run_id,source_system,dataset,stage,outcome,occurred_at)
        select gen_random_uuid(), ingestion_run_id,'LIGHTSPEED','lightspeed-payments','CANONICALIZED','SUCCESS',now()
        from raw_record where fetcher_identity='lightspeed-payments'
        """);
  }

  @Test
  void realGroupedSplitTendersRemainIdempotentAndReachResolvedTotals() throws Exception {
    byte[] body =
        envelope(
            Files.readString(
                Path.of("src/test/resources/fixtures/lightspeed/payments_sample.csv")));
    service.ingest(body);
    service.ingest(body);
    assertThat(jdbc.queryForObject("select count(*) from canonical_payment", Long.class))
        .isEqualTo(3);
    projection.flushPendingDates();
    var days = metrics.dailyMix(LocalDate.parse("2026-09-19"), LocalDate.parse("2026-09-20"));
    assertThat(days).hasSize(3);
    assertThat(days.stream().map(d -> d.amount()).reduce(BigDecimal.ZERO, BigDecimal::add))
        .isEqualByComparingTo("295.50");
    assertThat(days.stream().mapToLong(d -> d.count()).sum()).isEqualTo(6);
    assertThat(days.stream().map(d -> d.tip()).reduce(BigDecimal.ZERO, BigDecimal::add))
        .isEqualByComparingTo("1");
  }

  @Test
  void ambiguousPaymentModeRowsRetainRawFailureAndCannotReplaceExistingFacts() throws Exception {
    String csv =
        Files.readString(Path.of("src/test/resources/fixtures/lightspeed/payments_sample.csv"));
    service.ingest(envelope(csv));
    String[] rows = csv.split("\n");
    byte[] bad = envelope(csv + rows[1].replace(",,4,Tyro", ",Tap to Pay,4,Tyro") + "\n");
    assertThatThrownBy(() -> service.ingest(bad))
        .hasFieldOrPropertyWithValue("failureType", "UNSAFE_PAYMENT_GRAIN");
    UUID raw = latestRaw();
    assertThat(ledger.payloadBytes(raw)).containsExactly(bad);
    assertThat(jdbc.queryForObject("select count(*) from canonical_payment", Long.class))
        .isEqualTo(3);
    assertThat(
            jdbc.queryForList(
                "select stage || ':' || outcome from ingestion_stage where ingestion_run_id=(select ingestion_run_id from raw_record where id=?)",
                String.class,
                raw))
        .containsExactly("PARSED:FAILED");
  }

  @Test
  void malformedRowPublishesGoodRowsWithADurableNoteAndCanBeCorrectedIdempotently()
      throws Exception {
    String csv = fixture();
    byte[] bad = envelope(csv.replace("SP-101 0920000002", ""));
    service.ingest(bad);
    UUID original = latestRaw();
    service.ingest(bad);
    assertThat(ledger.payloadBytes(original)).containsExactly(bad);
    assertThat(jdbc.queryForObject("select count(*) from canonical_payment", Long.class))
        .isEqualTo(2);
    assertThat(status(original)).isEqualTo("SUCCESS");
    assertThat(issues.unresolvedRows(original))
        .containsExactly(
            new PaymentImportIssues.RowRejection(
                4, "MISSING_SALE_NUMBER", LocalDate.parse("2026-09-20")));

    assertThatThrownBy(
            () -> metrics.dailyMix(LocalDate.parse("2026-09-19"), LocalDate.parse("2026-09-20")))
        .isInstanceOf(com.goldys.platform.semantic.ProjectionPendingException.class);
    projection.flushPendingDates();

    byte[] corrected = envelope(csv);
    UUID correction = recovery.recover(original, corrected);
    assertThat(status(correction)).isEqualTo("SUCCESS");
    assertThat(status(original)).isEqualTo("SUCCESS");
    assertThat(issues.unresolvedRows(original)).isEmpty();
    assertThat(
            metrics.dailyMix(LocalDate.parse("2026-09-19"), LocalDate.parse("2026-09-20")).stream()
                .map(d -> d.amount())
                .reduce(BigDecimal.ZERO, BigDecimal::add))
        .isEqualByComparingTo("295.50");
    recovery.recover(original, corrected);
    assertThat(jdbc.queryForObject("select count(*) from canonical_payment", Long.class))
        .isEqualTo(3);
  }

  @Test
  void wholeReportHoldRejectsEmptyAndChangedPopulationCorrections() throws Exception {
    String csv = fixture();
    String duplicate = csv.lines().skip(1).findFirst().orElseThrow();
    assertThatThrownBy(() -> service.ingest(envelope(csv + "\n" + duplicate + "\n")))
        .hasFieldOrPropertyWithValue("failureType", "UNSAFE_PAYMENT_GRAIN");
    UUID original = latestRaw();
    for (String correction : java.util.List.of(csv, csv.lines().findFirst().orElseThrow() + "\n")) {
      assertThatThrownBy(() -> recovery.recover(original, envelope(correction)))
          .hasMessageContaining(
              "Whole-report recovery requires verified source population evidence");
      assertThat(issues.unresolvedRows(original))
          .containsExactly(
              new PaymentImportIssues.RowRejection(0, "PAYMENT_REPORT_WITHHELD", null));
      assertThat(jdbc.queryForObject("select count(*) from canonical_payment", Long.class))
          .isZero();
    }
  }

  @Test
  void correctionCannotChangePreviouslyAcceptedRows() throws Exception {
    String csv = fixture();
    service.ingest(envelope(csv.replace("SP-101 0920000002", "")));
    UUID original = latestRaw();
    assertThatThrownBy(
            () -> recovery.recover(original, envelope(csv.replace(",222,55.5,", ",223,55.5,"))))
        .hasMessage("Correction changed an already accepted payment row");
    assertThat(jdbc.queryForObject("select count(*) from canonical_payment", Long.class))
        .isEqualTo(2);
    assertThat(issues.unresolvedRows(original)).hasSize(1);
  }

  @Test
  void recoveryInsertsMissingRowsAndSkipsAndReportsConflictingNewerPayment() throws Exception {
    String csv = fixture();
    service.ingest(
        envelope(csv.replace(",222,55.5,", ",bad,55.5,").replace(",36.50,36.50,", ",bad,36.50,")));
    UUID original = latestRaw();
    String[] rows = csv.split("\n");
    service.ingest(
        envelope(rows[0] + "\n" + rows[3].replace(",36.50,36.50,", ",40,36.50,") + "\n"));

    UUID correction = recovery.recover(original, envelope(csv));

    assertThat(jdbc.queryForObject("select count(*) from canonical_payment", Long.class))
        .isEqualTo(3);
    assertThat(jdbc.queryForObject("select sum(amount) from canonical_payment", BigDecimal.class))
        .isEqualByComparingTo("299");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_payment where superseded_at is not null",
                Long.class))
        .isZero();
    assertThat(issues.unresolvedRows(original)).isEmpty();
    assertThat(stages(correction)).contains("CANONICALIZED:SUCCESS");
    assertThat(notes(correction))
        .singleElement()
        .asString()
        .startsWith("1 changed payment rows held (1 financial, 0 metadata-only; fields: amount)")
        .contains("existing facts kept");
  }

  @Test
  void registerRenameTakesTheNewNameWhileNewRowsPublish() throws Exception {
    String csv = fixture();
    String[] rows = csv.split("\n");
    service.ingest(envelope(rows[0] + "\n" + rows[1].replace(",BAR.2,", ",Bar 3,") + "\n"));
    String nextDay =
        String.join(
            "\n",
            rows[0],
            rows[1].replace(",BAR.2,", ",BAR 3,"),
            rows[2]
                .replace("SP-100 0919000001", "SP-102 0920000003")
                .replace(",2026-09-19,", ",2026-09-20,"),
            rows[3]);

    byte[] delivery = envelope(nextDay + "\n");
    service.ingest(delivery);
    UUID raw = latestRaw();

    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_payment where superseded_at is null", Long.class))
        .isEqualTo(3);
    assertThat(
            jdbc.queryForList(
                "select register_name from canonical_payment where sale_number='SP-100 0919000001' order by recorded_at",
                String.class))
        .containsExactly("Bar 3", "BAR 3");
    assertThat(
            jdbc.queryForObject(
                "select register_name from canonical_payment where sale_number='SP-100 0919000001' and superseded_at is null",
                String.class))
        .isEqualTo("BAR 3");
    assertThat(stages(raw))
        .contains("CANONICALIZED:SUCCESS")
        .doesNotContain("CANONICALIZED:FAILED");
    assertThat(issues.unresolvedRows(raw)).isEmpty();
    assertThat(notes(raw)).isEmpty();

    service.ingest(delivery);
    assertThat(jdbc.queryForObject("select count(*) from canonical_payment", Long.class))
        .isEqualTo(4);
    assertThat(issues.coverageAll().unresolvedRows()).isZero();
  }

  @Test
  void recoveringAnOlderDeliveryAfterANewerRenameKeepsTheNewerName() throws Exception {
    String csv = fixture();
    service.ingest(envelope(csv.replace(",BAR.2,", ",Bar 3,").replace("SP-101 0920000002", "")));
    UUID older = latestRaw();
    service.ingest(envelope(csv.replace(",BAR.2,", ",BAR 3,")));

    UUID correction = recovery.recover(older, envelope(csv.replace(",BAR.2,", ",Bar 3,")));

    assertThat(
            jdbc.queryForList(
                "select distinct register_name from canonical_payment where sale_number='SP-100 0919000001' and superseded_at is null",
                String.class))
        .containsExactly("BAR 3");
    assertThat(jdbc.queryForObject("select count(*) from canonical_payment", Long.class))
        .isEqualTo(5);
    assertThat(issues.unresolvedRows(older)).isEmpty();
    assertThat(notes(correction)).isEmpty();
    assertThat(stages(correction)).contains("CANONICALIZED:SUCCESS");

    service.ingest(envelope(csv.replace(",BAR.2,", ",BAR 4,")));
    assertThat(
            jdbc.queryForList(
                "select distinct register_name from canonical_payment where sale_number='SP-100 0919000001' and superseded_at is null",
                String.class))
        .containsExactly("BAR 4");
  }

  @Test
  void failedResolutionRollsBackInsertedFacts() throws Exception {
    byte[] body = envelope(fixture());
    service.ingest(body);
    UUID original = latestRaw();
    jdbc.update("truncate canonical_payment,resolved_payment_day");
    assertThatThrownBy(() -> recovery.recover(original, body))
        .hasMessage("Original payment report has no unresolved import hold");
    assertThat(jdbc.queryForObject("select count(*) from canonical_payment", Long.class)).isZero();
    assertThat(jdbc.queryForObject("select count(*) from resolved_payment_day", Long.class))
        .isZero();
  }

  @Test
  void explicitRetryCompletesInterruptedPublicationWithoutInventingCorrection() throws Exception {
    UUID original = capture(envelope(fixture()));
    assertThat(issues.coverageAll().hasUndatedRows()).isTrue();
    assertThat(issues.outstanding(100))
        .extracting(PaymentImportIssues.HeldReport::rawId)
        .contains(original);
    UUID correction = recovery.retry(original);
    assertThat(status(correction)).isEqualTo("SUCCESS");
    assertThat(issues.unresolvedRows(original)).isEmpty();
    assertThat(jdbc.queryForObject("select count(*) from canonical_payment", Long.class))
        .isEqualTo(3);
  }

  @Test
  void publishedBytesCloseALaterUnfinishedAttemptAndRetryIsIdempotent() throws Exception {
    byte[] body = envelope(fixture());
    UUID first = capture(body);
    recovery.retry(first);
    recovery.retry(first);
    UUID second = capture(body);
    assertThat(issues.coverageAll().hasUndatedRows()).isFalse();
    assertThat(issues.unresolvedRows(second)).isEmpty();
    assertThat(issues.outstanding(100))
        .extracting(PaymentImportIssues.HeldReport::rawId)
        .doesNotContain(first, second);
    recovery.retry(second);
    assertThat(issues.coverageAll().unresolvedRows()).isZero();
    assertThat(jdbc.queryForObject("select count(*) from canonical_payment", Long.class))
        .isEqualTo(3);
  }

  @Test
  void metadataConflictRetainsRawAndExistingFacts() throws Exception {
    byte[] original = envelope(fixture());
    service.ingest(original);
    byte[] changed = envelope(fixture().replace("Example Staff", "Changed Staff"));
    service.ingest(changed);
    assertThat(ledger.payloadBytes(latestRaw())).containsExactly(changed);
    assertThat(jdbc.queryForObject("select count(*) from canonical_payment", Long.class))
        .isEqualTo(3);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_payment where staff_name='Example Staff'",
                Long.class))
        .isEqualTo(3);
    assertThat(issues.coverageAll().hasUndatedRows()).isFalse();
    assertThat(issues.coverageAll().unresolvedRows()).isEqualTo(3);
    assertThat(notes(latestRaw())).singleElement().asString().contains("fields: staff_name)");
  }

  @Test
  void abruptInterruptionBeforeOrAfterFirstRowRemainsHeldAcrossStartup() throws Exception {
    for (int committedRows : new int[] {0, 1}) {
      jdbc.update("truncate canonical_payment,resolved_payment_day");
      clearIssues();
      var calls = new java.util.concurrent.atomic.AtomicInteger();
      org.mockito.Mockito.doAnswer(
              call -> {
                assertThat(issues.coverageAll().hasUndatedRows()).isTrue();
                assertThat(issues.outstanding(100))
                    .extracting(PaymentImportIssues.HeldReport::rawId)
                    .contains(latestRaw());
                if (calls.getAndIncrement() == committedRows)
                  throw new AssertionError("simulated process loss");
                call.callRealMethod();
                return null;
              })
          .when(canonical)
          .record(org.mockito.ArgumentMatchers.any());
      assertThatThrownBy(() -> service.ingest(envelope(fixture())))
          .isInstanceOf(AssertionError.class);
      org.mockito.Mockito.reset(canonical);
      UUID original = latestRaw();
      assertThat(jdbc.queryForObject("select count(*) from canonical_payment", Long.class))
          .isEqualTo(committedRows);
      assertThat(
              issues
                  .coverage(LocalDate.parse("2026-09-19"), LocalDate.parse("2026-09-20"))
                  .hasUndatedRows())
          .isTrue();
      assertThat(issues.outstanding(100))
          .extracting(PaymentImportIssues.HeldReport::rawId)
          .contains(original);
      context.publishEvent(
          new org.springframework.boot.context.event.ApplicationStartedEvent(
              new org.springframework.boot.SpringApplication(),
              new String[0],
              (org.springframework.context.ConfigurableApplicationContext) context,
              java.time.Duration.ZERO));
      startup.run(new org.springframework.boot.DefaultApplicationArguments());
      assertThat(status(original)).isEqualTo("PARTIAL");
      assertThat(
              jdbc.queryForList(
                  "select failure_type from ingestion_failure where ingestion_run_id=(select ingestion_run_id from raw_record where id=?)",
                  String.class,
                  original))
          .contains("RUN_INTERRUPTED");
      assertThat(issues.unresolvedRows(original))
          .containsExactly(
              new PaymentImportIssues.RowRejection(0, "PAYMENT_PUBLICATION_PENDING", null));
      assertThat(issues.coverageAll().hasUndatedRows()).isTrue();
      recovery.retry(original);
      assertThat(issues.coverageAll().unresolvedRows()).isZero();
      assertThat(jdbc.queryForObject("select count(*) from canonical_payment", Long.class))
          .isEqualTo(3);
    }
  }

  private UUID capture(byte[] body) {
    return ingestion.ingestPushForProcessing(
        "LIGHTSPEED",
        "lightspeed-payments",
        FetchMethod.FILE_EXPORT,
        "application/json",
        body,
        "UTF-8",
        "lightspeed-payments");
  }

  private java.util.List<String> stages(UUID rawId) {
    return jdbc.queryForList(
        "select stage || ':' || outcome from ingestion_stage where ingestion_run_id=(select ingestion_run_id from raw_record where id=?)",
        String.class,
        rawId);
  }

  private java.util.List<String> notes(UUID rawId) {
    return jdbc.queryForList(
        "select detail from ingestion_failure where failure_type='PAYMENT_REVISION_HELD' and ingestion_run_id=(select ingestion_run_id from raw_record where id=?)",
        String.class,
        rawId);
  }

  private String fixture() throws Exception {
    return Files.readString(Path.of("src/test/resources/fixtures/lightspeed/payments_sample.csv"));
  }

  private String status(UUID rawId) {
    return jdbc.queryForObject(
        "select status from ingestion_run where id=(select ingestion_run_id from raw_record where id=?)",
        String.class,
        rawId);
  }

  @Test
  void conflictingRedeliveryAndHistoricalReplayPreserveAcceptedFact() throws Exception {
    String header =
        "Payment Data Created Date,Payments Sale Number,Payment Data Amount,Payment Data Reconciled\n";
    byte[] a = envelope(header + "2026-11-11,replay-test,100,Reconciled\n");
    byte[] b = envelope(header + "2026-11-11,replay-test,200,Reconciled\n");
    service.ingest(a);
    UUID oldRaw = latestRaw();
    service.ingest(b);
    service.ingest(a);
    for (int attempt = 0; attempt < 2; attempt++) {
      assertThatThrownBy(() -> service.backfill(new RawLedgerQuery.RawPayload(oldRaw, a)))
          .hasFieldOrPropertyWithValue("failureType", "PAYMENT_REPLAY_WITHHELD");
      assertThat(jdbc.queryForObject("select count(*) from canonical_payment", Long.class))
          .isEqualTo(1);
      assertThat(
              jdbc.queryForObject(
                  "select amount from canonical_payment where superseded_at is null",
                  BigDecimal.class))
          .isEqualByComparingTo("100");
    }
  }

  private byte[] envelope(String csv) throws Exception {
    return new ObjectMapper()
        .writeValueAsBytes(
            Map.of("attachment", Map.of("data", csv), "delivery", UUID.randomUUID().toString()));
  }

  private UUID latestRaw() {
    return jdbc.queryForObject(
        "select id from raw_record where fetcher_identity='lightspeed-payments' order by fetched_at desc limit 1",
        UUID.class);
  }
}
