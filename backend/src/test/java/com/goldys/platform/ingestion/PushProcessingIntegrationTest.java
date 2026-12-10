package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.*;

import com.goldys.platform.connectors.lightspeed.LightspeedSaleItemIngestService;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class PushProcessingIntegrationTest {
  @Autowired IngestionService ingestion;
  @Autowired LightspeedSaleItemIngestService saleItems;
  @Autowired RawRecordRepository raw;
  @Autowired IngestionRunRepository runs;
  @Autowired IngestionFailureRepository failures;
  @Autowired IngestionStageRepository stages;
  @Autowired IngestionRunService runService;
  @Autowired org.springframework.transaction.PlatformTransactionManager transactions;
  @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;

  @Test
  void failedWebhookParseKeepsExactBytesAndCannotRemainSuccessful() {
    byte[] bytes = "incomplete-json".getBytes(StandardCharsets.UTF_8);
    assertThatThrownBy(() -> saleItems.ingest(bytes)).isInstanceOf(RuntimeException.class);
    var run =
        runs.latestPerConnector().stream()
            .filter(r -> r.connectorName().equals("lightspeed-sale-items"))
            .findFirst()
            .orElseThrow();
    assertThat(run.status()).isEqualTo(IngestionStatus.PARTIAL);
    assertThat(raw.findByIngestionRunId(run.id()))
        .singleElement()
        .satisfies(record -> assertThat(record.payloadBytes()).isEqualTo(bytes));
    assertThat(failures.findByIngestionRunIdOrderByOccurredAtAsc(run.id()))
        .extracting(IngestionFailure::failureType)
        .containsExactly("PROCESSING_PARSED_FAILED");
  }

  @Test
  void laterSuccessfulStageDoesNotEraseTheFailureHistory() {
    var rawId =
        ingestion.ingestPushForProcessing(
            "LIGHTSPEED",
            "processing-test",
            FetchMethod.FILE_EXPORT,
            "application/json",
            new byte[] {1},
            null,
            "processing-test");
    var runId = raw.findById(rawId).orElseThrow().ingestionRunId();
    ingestion.recordProcessingStage(
        rawId, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.FAILED);
    ingestion.recordProcessingStage(
        rawId, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS);
    assertThat(runs.findById(runId).orElseThrow().status()).isEqualTo(IngestionStatus.PARTIAL);
    assertThat(failures.findByIngestionRunIdOrderByOccurredAtAsc(runId)).hasSize(1);
  }

  @Test
  void actualIngressRetainsActionableClassifiedReasonWithoutSourceExceptionText() {
    var parser =
        org.mockito.Mockito.mock(
            com.goldys.platform.connectors.lightspeed.LightspeedSaleItemCsvParser.class);
    String sensitive = "private-source-value-and-token";
    var failure =
        new com.goldys.platform.ingestion.port.ConnectorFetchException(
            "UNSAFE_REPORT_GRAIN", sensitive);
    org.mockito.Mockito.when(parser.parse(org.mockito.ArgumentMatchers.any())).thenThrow(failure);
    var canonical =
        org.mockito.Mockito.mock(com.goldys.platform.canonical.CanonicalSaleItemIngest.class);
    var service = new LightspeedSaleItemIngestService(ingestion, canonical, parser);
    byte[] bytes =
        ("classified-ingress-" + java.util.UUID.randomUUID()).getBytes(StandardCharsets.UTF_8);
    assertThatThrownBy(() -> service.ingestCsv(bytes)).isSameAs(failure);
    var rawId =
        jdbc.queryForObject(
            "select id from raw_record where payload_bytes=?", java.util.UUID.class, bytes);
    var runId = raw.findById(rawId).orElseThrow().ingestionRunId();
    assertThat(failures.findByIngestionRunIdOrderByOccurredAtAsc(runId))
        .singleElement()
        .satisfies(
            receipt -> {
              assertThat(receipt.failureType()).isEqualTo("PROCESSING_PARSED_FAILED");
              assertThat(receipt.detail())
                  .contains("UNSAFE_REPORT_GRAIN", "verified receipt-line report")
                  .doesNotContain(sensitive);
              assertThat(receipt.stackTrace()).isNull();
            });
    assertThat(status(rawId)).isEqualTo(IngestionStatus.PARTIAL);
  }

  @Test
  void genericFailureDiagnosticsNeverCopyExceptionMessages() {
    var rawId = pending("safe-generic-diagnostics");
    ingestion.recordProcessingStage(
        rawId,
        IngestionStageKind.CANONICALIZED,
        IngestionStageOutcome.FAILED,
        new IllegalStateException("private-payload-and-password"));
    var runId = raw.findById(rawId).orElseThrow().ingestionRunId();
    assertThat(failures.findByIngestionRunIdOrderByOccurredAtAsc(runId))
        .singleElement()
        .satisfies(
            receipt ->
                assertThat(receipt.detail())
                    .contains("PROCESSING_EXCEPTION")
                    .doesNotContain("private-payload-and-password"));
  }

  @Test
  void actualSaleItemIngressRemainsPendingIfProcessStopsBeforeFirstStage() {
    var parser =
        org.mockito.Mockito.mock(
            com.goldys.platform.connectors.lightspeed.LightspeedSaleItemCsvParser.class);
    var interrupted = new AssertionError("simulated process interruption after raw capture");
    org.mockito.Mockito.when(parser.parse(org.mockito.ArgumentMatchers.any()))
        .thenThrow(interrupted);
    var canonical =
        org.mockito.Mockito.mock(com.goldys.platform.canonical.CanonicalSaleItemIngest.class);
    var service = new LightspeedSaleItemIngestService(ingestion, canonical, parser);
    byte[] bytes =
        ("interrupted-ingress-" + java.util.UUID.randomUUID()).getBytes(StandardCharsets.UTF_8);
    assertThatThrownBy(() -> service.ingestCsv(bytes)).isSameAs(interrupted);
    var rawId =
        jdbc.queryForObject(
            "select id from raw_record where payload_bytes=?", java.util.UUID.class, bytes);
    assertThat(status(rawId)).isEqualTo(IngestionStatus.RUNNING);
    assertThat(raw.findById(rawId).orElseThrow().payloadBytes()).containsExactly(bytes);
    org.mockito.Mockito.verifyNoInteractions(canonical);
    runService.recoverDanglingRuns(java.time.Instant.now());
    assertThat(status(rawId)).isEqualTo(IngestionStatus.PARTIAL);
    var runId = raw.findById(rawId).orElseThrow().ingestionRunId();
    assertThat(failures.findByIngestionRunIdOrderByOccurredAtAsc(runId))
        .extracting(IngestionFailure::failureType)
        .containsExactly("RUN_INTERRUPTED");
  }

  @Test
  void rawOnlyPushStillCompletesWithoutProcessing() {
    var rawId =
        ingestion.ingestPush(
            "LIGHTSPEED",
            "raw-only-test",
            FetchMethod.FILE_EXPORT,
            "text/csv",
            new byte[] {1, 2},
            "UTF-8",
            "raw-only-test");
    assertThat(status(rawId)).isEqualTo(IngestionStatus.SUCCESS);
  }

  @Test
  void crashAfterRawCaptureIsRecoveredAsInterruptedRatherThanSuccessful() {
    var rawId = pending("crash-gap-test");
    assertThat(status(rawId)).isEqualTo(IngestionStatus.RUNNING);
    runService.recoverDanglingRuns(java.time.Instant.now());
    assertThat(status(rawId)).isEqualTo(IngestionStatus.PARTIAL);
    var runId = raw.findById(rawId).orElseThrow().ingestionRunId();
    assertThat(failures.findByIngestionRunIdOrderByOccurredAtAsc(runId))
        .extracting(IngestionFailure::failureType)
        .containsExactly("RUN_INTERRUPTED");
    assertThat(raw.findById(rawId).orElseThrow().payloadBytes()).containsExactly(1, 2);
  }

  @Test
  void parseSuccessRemainsRunningUntilCanonicalSuccessOrValidatedEmpty() {
    for (var outcome :
        java.util.List.of(IngestionStageOutcome.SUCCESS, IngestionStageOutcome.EMPTY)) {
      var rawId = pending("completed-stage-test-" + outcome);
      ingestion.recordProcessingStage(rawId, IngestionStageKind.PARSED, outcome);
      assertThat(status(rawId)).isEqualTo(IngestionStatus.RUNNING);
      ingestion.recordProcessingStage(rawId, IngestionStageKind.CANONICALIZED, outcome);
      assertThat(status(rawId)).isEqualTo(IngestionStatus.SUCCESS);
    }
  }

  @Test
  void failureReceiptsAndPartialStateSurviveAnAbortedCallerSqlTransaction() {
    var rawId = pending("aborted-stage-test");
    new org.springframework.transaction.support.TransactionTemplate(transactions)
        .executeWithoutResult(
            tx -> {
              assertThatThrownBy(() -> jdbc.execute("select 1 / 0"))
                  .isInstanceOf(org.springframework.dao.DataAccessException.class);
              ingestion.recordProcessingStage(
                  rawId, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.FAILED);
              tx.setRollbackOnly();
            });
    var runId = raw.findById(rawId).orElseThrow().ingestionRunId();
    assertThat(status(rawId)).isEqualTo(IngestionStatus.PARTIAL);
    assertThat(failures.findByIngestionRunIdOrderByOccurredAtAsc(runId))
        .extracting(IngestionFailure::failureType)
        .containsExactly("PROCESSING_CANONICALIZED_FAILED");
    assertThat(
            stages.findAll().stream()
                .filter(stage -> stage.ingestionRunId().equals(runId))
                .toList())
        .singleElement()
        .satisfies(stage -> assertThat(stage.outcome()).isEqualTo(IngestionStageOutcome.FAILED));
    ingestion.recordProcessingStage(
        rawId, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS);
    assertThat(status(rawId)).isEqualTo(IngestionStatus.PARTIAL);
  }

  @Test
  void identicalRedeliveryDoesNotStartASecondProcessingRun() throws Exception {
    byte[] bytes = ("redelivery-" + java.util.UUID.randomUUID()).getBytes(StandardCharsets.UTF_8);
    var inFlight = delivery(bytes);
    assertThat(inFlight).isPresent();
    assertThat(delivery(bytes)).isEmpty();
    ingestion.recordProcessingStage(
        inFlight.orElseThrow(), IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS);
    assertThat(delivery(bytes)).isEmpty();
    assertThat(deliveries(bytes)).isEqualTo(1);
    assertThat(
            ingestion.ingestDeliveryForProcessing(
                "LIGHTSPEED",
                "delivery-other",
                FetchMethod.FILE_EXPORT,
                "application/json",
                bytes,
                "UTF-8",
                "delivery-other"))
        .isPresent();
  }

  @Test
  void concurrentIdenticalDeliveriesAdmitOneProcessingRun() throws Exception {
    byte[] bytes = ("concurrent-" + java.util.UUID.randomUUID()).getBytes(StandardCharsets.UTF_8);
    var pool = java.util.concurrent.Executors.newFixedThreadPool(4);
    try {
      var start = new java.util.concurrent.CountDownLatch(1);
      var attempts =
          new java.util.ArrayList<
              java.util.concurrent.Future<java.util.Optional<java.util.UUID>>>();
      for (int i = 0; i < 4; i++)
        attempts.add(
            pool.submit(
                () -> {
                  start.await();
                  return delivery(bytes);
                }));
      start.countDown();
      int admitted = 0;
      for (var attempt : attempts)
        if (attempt.get(30, java.util.concurrent.TimeUnit.SECONDS).isPresent()) admitted++;
      assertThat(admitted).isEqualTo(1);
      assertThat(deliveries(bytes)).isEqualTo(1);
    } finally {
      pool.shutdownNow();
    }
  }

  @Test
  void redeliveryAfterAFailedProcessingStageMayRetry() {
    byte[] bytes = ("retry-" + java.util.UUID.randomUUID()).getBytes(StandardCharsets.UTF_8);
    var first = delivery(bytes).orElseThrow();
    ingestion.recordProcessingStage(
        first,
        IngestionStageKind.PARSED,
        IngestionStageOutcome.FAILED,
        new IllegalStateException("database unavailable"));
    assertThat(delivery(bytes)).isPresent();
    assertThat(deliveries(bytes)).isEqualTo(2);
  }

  private java.util.Optional<java.util.UUID> delivery(byte[] bytes) {
    return ingestion.ingestDeliveryForProcessing(
        "LIGHTSPEED",
        "delivery-test",
        FetchMethod.FILE_EXPORT,
        "application/json",
        bytes,
        "UTF-8",
        "delivery-test");
  }

  private long deliveries(byte[] bytes) {
    return jdbc.queryForObject(
        "select count(*) from raw_record where fetcher_identity='delivery-test' and payload_sha256=?",
        Long.class,
        RawPayloadService.sha256Hex(bytes));
  }

  private java.util.UUID pending(String connector) {
    return ingestion.ingestPushForProcessing(
        "LIGHTSPEED",
        connector,
        FetchMethod.FILE_EXPORT,
        "text/csv",
        new byte[] {1, 2},
        "UTF-8",
        connector);
  }

  private IngestionStatus status(java.util.UUID rawId) {
    var runId = raw.findById(rawId).orElseThrow().ingestionRunId();
    return runs.findById(runId).orElseThrow().status();
  }
}
