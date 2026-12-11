package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.*;

import com.goldys.platform.connectors.ctb.CtInvoiceCsvIngestService;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class SftpDeliveryRecoveryIntegrationTest {
  @Autowired SftpDeliveryRecovery recovery;
  @org.springframework.test.context.bean.override.mockito.MockitoSpyBean IngestionService ingestion;
  @Autowired CtInvoiceCsvIngestService csv;
  @Autowired JdbcTemplate jdbc;
  @Autowired PlatformTransactionManager manager;

  @Test
  void heldRealExportIsAcknowledgedKeepsHoldVisibleAndRestartDoesNotReopenIt() throws Exception {
    byte[] bytes =
        Files.readAllBytes(Path.of("src/test/resources/fixtures/ctb/invoice-identity-hold.csv"));
    String ref = reference();
    AtomicInteger acked = new AtomicInteger();
    var first =
        recovery.processDelivery(
            poll(),
            ref,
            true,
            bytes,
            retained -> {
              var result =
                  csv.processRetained(
                      bytes,
                      retained.rawId(),
                      hold ->
                          retained
                              .recordHold()
                              .accept(
                                  new SftpDeliveryRecovery.OccurrenceHold(
                                      hold.exportPosition(),
                                      hold.lineCount(),
                                      hold.failureType())));
              assertThat(result.acceptedInvoices()).isEqualTo(1);
              assertThat(result.acceptedLines()).isEqualTo(3);
              return new SftpDeliveryRecovery.ProcessingResult(
                  result.acceptedInvoices(),
                  result.acceptedLines(),
                  result.holds().stream()
                      .map(
                          h ->
                              new SftpDeliveryRecovery.OccurrenceHold(
                                  h.exportPosition(), h.lineCount(), h.failureType()))
                      .toList(),
                  "INVOICE_WITHHELD");
            },
            acked::incrementAndGet);
    assertThat(first).isEqualTo(SftpDeliveryRecovery.Outcome.COMPLETE);
    assertThat(acked).hasValue(1);
    var row = row(ref);
    assertThat(row.state()).isEqualTo("COMPLETE");
    assertThat(row.failureType()).isEqualTo("INVOICE_WITHHELD");
    assertThat(recovery.detail(row.id()).holds()).hasSize(1);
    assertThat(
            jdbc.queryForList(
                "select failure_type from ingestion_failure where ingestion_run_id=?",
                String.class,
                row.childRunId()))
        .containsExactly("INVOICE_IDENTITY_WITHHELD");
    assertThat(
            jdbc.queryForObject(
                "select outcome from ingestion_stage where ingestion_run_id=? and stage='CANONICALIZED'",
                String.class,
                row.childRunId()))
        .isEqualTo("SUCCESS");
    jdbc.update("update ingestion_run set status='SUCCESS' where id=?", row.childRunId());
    assertThat(ingestion.outstandingSftpRuns())
        .anySatisfy(held -> assertThat(held.evidence().runId()).isEqualTo(row.childRunId()));
    assertThat(
            jdbc.queryForObject(
                "select held_lines from sftp_delivery_attempt where delivery_id=? and phase='PROCESS'",
                Integer.class,
                row.id()))
        .isEqualTo(6);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_invoice_line where invoice_number='INV-WINE' and superseded_at is null",
                Integer.class))
        .isEqualTo(3);
    var restarted = new SftpDeliveryRecovery(jdbc, ingestion, manager);
    assertThat(
            restarted.processDelivery(
                poll(),
                ref,
                true,
                bytes,
                r -> {
                  throw new AssertionError("Reprocessed hold");
                },
                () -> {}))
        .isEqualTo(SftpDeliveryRecovery.Outcome.DEFERRED);
    assertThat(row(ref).attemptCount()).isEqualTo(2);
    assertThat(acked).hasValue(1);
    assertThatThrownBy(
            () ->
                jdbc.update(
                    "delete from sftp_delivery_occurrence_hold where attempt_id in (select id from sftp_delivery_attempt where delivery_id=?)",
                    row.id()))
        .isInstanceOf(RuntimeException.class);
  }

  @Test
  void retryBudgetAndLongerDelayPersistAcrossRestartAndExhaust() {
    String ref = reference();
    byte[] bytes = {1};
    AtomicInteger calls = new AtomicInteger();
    java.util.function.Function<
            SftpDeliveryRecovery.RetainedDelivery, SftpDeliveryRecovery.ProcessingResult>
        failure =
            r -> {
              calls.incrementAndGet();
              throw new IllegalStateException(
                  "Adapter wrapper",
                  new SftpDeliveryRecovery.RetryableFailure(
                      Duration.ofHours(2), new java.net.SocketTimeoutException()));
            };
    recovery.processDelivery(poll(), ref, true, bytes, failure, () -> {});
    assertThat(row(ref).nextEligibleAt()).isAfter(java.time.Instant.now().plusSeconds(7000));
    assertThat(
            jdbc.queryForObject(
                "select a.failure_detail from sftp_delivery_attempt a join sftp_delivery_recovery d on d.id=a.delivery_id where d.delivery_ref=?",
                String.class,
                ref))
        .contains("java.lang.IllegalStateException <- ")
        .contains("java.net.SocketTimeoutException")
        .doesNotContain("Adapter wrapper");
    var restarted = new SftpDeliveryRecovery(jdbc, ingestion, manager);
    restarted.processDelivery(poll(), ref, true, bytes, failure, () -> {});
    assertThat(calls).hasValue(1);
    for (int n = 0; n < 3; n++) {
      jdbc.update(
          "update sftp_delivery_recovery set next_eligible_at=now()-interval '1 minute' where delivery_ref=?",
          ref);
      restarted.processDelivery(poll(), ref, true, bytes, failure, () -> {});
    }
    assertThat(row(ref).state()).isEqualTo("EXHAUSTED");
    restarted.processDelivery(poll(), ref, true, bytes, failure, () -> {});
    assertThat(calls).hasValue(4);
    var exhausted = row(ref);
    restarted.authorizeRetry(
        UUID.randomUUID(), exhausted.id(), exhausted.version(), "Reviewed transient failure");
    assertThatThrownBy(
            () ->
                restarted.authorizeRetry(
                    UUID.randomUUID(), exhausted.id(), exhausted.version(), "Duplicate"))
        .isInstanceOf(IllegalArgumentException.class);
    restarted.processDelivery(poll(), ref, true, bytes, failure, () -> {});
    assertThat(calls).hasValue(5);
  }

  @Test
  void persistedClaimRejectsConcurrentAndRestartedWorkersAndExplicitRetry() throws Exception {
    String ref = reference();
    byte[] bytes = {2};
    CountDownLatch entered = new CountDownLatch(1), release = new CountDownLatch(1);
    UUID firstPoll = poll(), secondPoll = poll();
    try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
      var first =
          executor.submit(
              () ->
                  recovery.processDelivery(
                      firstPoll,
                      ref,
                      true,
                      bytes,
                      r -> {
                        entered.countDown();
                        try {
                          if (!release.await(10, TimeUnit.SECONDS))
                            throw new AssertionError("Timed out");
                        } catch (InterruptedException e) {
                          throw new AssertionError(e);
                        }
                        throw new AssertionError("Simulated process death");
                      },
                      () -> {}));
      assertThat(entered.await(10, TimeUnit.SECONDS)).isTrue();
      assertThat(
              recovery.processDelivery(
                  secondPoll,
                  ref,
                  true,
                  bytes,
                  r -> {
                    throw new AssertionError("Concurrent processing");
                  },
                  () -> {}))
          .isEqualTo(SftpDeliveryRecovery.Outcome.DEFERRED);
      var active = row(ref);
      assertThatThrownBy(
              () ->
                  recovery.authorizeRetry(
                      UUID.randomUUID(), active.id(), active.version(), "Unsafe takeover"))
          .isInstanceOf(IllegalArgumentException.class);
      release.countDown();
      assertThatThrownBy(first::get).hasCauseInstanceOf(AssertionError.class);
    }
    assertThat(
            new SftpDeliveryRecovery(jdbc, ingestion, manager)
                .processDelivery(
                    poll(),
                    ref,
                    true,
                    bytes,
                    r -> {
                      throw new AssertionError("Restart takeover");
                    },
                    () -> {}))
        .isEqualTo(SftpDeliveryRecovery.Outcome.DEFERRED);
    assertThat(row(ref).state()).isEqualTo("PROCESSING");
  }

  @Test
  void acknowledgementFailureAndExplicitRetryNeverReprocess() {
    String ref = reference();
    byte[] bytes = {3};
    AtomicInteger processed = new AtomicInteger(), acked = new AtomicInteger();
    recovery.processDelivery(
        poll(),
        ref,
        true,
        bytes,
        r -> {
          processed.incrementAndGet();
          return success();
        },
        () -> {
          throw new IllegalStateException("Move requires review");
        });
    var held = row(ref);
    assertThat(held.state()).isEqualTo("HELD");
    recovery.authorizeRetry(UUID.randomUUID(), held.id(), held.version(), "Reviewed remote move");
    recovery.processDelivery(
        poll(),
        ref,
        true,
        bytes,
        r -> {
          throw new AssertionError("Canonicalized twice");
        },
        acked::incrementAndGet);
    assertThat(processed).hasValue(1);
    assertThat(acked).hasValue(1);
    assertThat(row(ref).state()).isEqualTo("COMPLETE");
  }

  @Test
  void upgradeBootstrapsKnownExactHoldAndAcknowledgesWithoutNewRawCapture() {
    String ref = reference();
    byte[] bytes = {4};
    UUID raw =
        ingestion.ingestPush(
            "CTB",
            "ctb-invoices",
            FetchMethod.FILE_EXPORT,
            "text/csv",
            bytes,
            "UTF-8",
            "ctb-invoices",
            ref);
    ingestion.recordQualification(raw, "INVOICE_IDENTITY_WITHHELD", "Identity requires review");
    ingestion.recordStage(raw, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.FAILED);
    AtomicInteger acked = new AtomicInteger();
    assertThat(
            recovery.processDelivery(
                poll(),
                ref,
                true,
                bytes,
                r -> {
                  throw new AssertionError("Upgraded hold replayed");
                },
                acked::incrementAndGet))
        .isEqualTo(SftpDeliveryRecovery.Outcome.COMPLETE);
    assertThat(acked).hasValue(1);
    assertThat(row(ref).state()).isEqualTo("COMPLETE");
    assertThat(row(ref).failureType()).isEqualTo("INVOICE_WITHHELD");
    assertThat(row(ref).rawId()).isEqualTo(raw);
    assertThat(row(ref).attemptCount()).isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from raw_record where source_record_ref=?", Integer.class, ref))
        .isEqualTo(1);
  }

  @Test
  void persistedOccurrenceHoldWinsOverLaterTransientFailure() {
    String ref = reference();
    recovery.processDelivery(
        poll(),
        ref,
        true,
        new byte[] {8},
        retained -> {
          retained
              .recordHold()
              .accept(new SftpDeliveryRecovery.OccurrenceHold(1, 6, "INVOICE_IDENTITY_WITHHELD"));
          throw new org.springframework.dao.TransientDataAccessResourceException(
              "Later sibling failed");
        },
        () -> {});
    assertThat(row(ref).state()).isEqualTo("HELD");
    assertThat(row(ref).failureType()).isEqualTo("INVOICE_WITHHELD");
    assertThat(recovery.detail(row(ref).id()).holds()).hasSize(1);
  }

  @Test
  void recoveryEvidenceRejectsTruncateIncludingCascade() {
    for (String table :
        List.of(
            "sftp_delivery_retry_authorization",
            "sftp_delivery_occurrence_hold",
            "sftp_delivery_attempt")) {
      assertThatThrownBy(() -> jdbc.execute("truncate table " + table + " cascade"))
          .isInstanceOf(org.springframework.dao.DataAccessException.class);
    }
  }

  @Test
  void realPollerPreservesHeldDigestAcrossSevenHoursAndProcessesChangedAndIndependentFiles()
      throws Exception {
    byte[] bytes =
        Files.readAllBytes(Path.of("src/test/resources/fixtures/ctb/invoice-identity-hold.csv"));
    String path = UUID.randomUUID() + ".csv";
    String otherPath = UUID.randomUUID() + ".csv";
    var held = new SftpDrop.SftpFile(path, path);
    var other = new SftpDrop.SftpFile(otherPath, otherPath);
    var drop = org.mockito.Mockito.mock(SftpDrop.class);
    org.mockito.Mockito.when(drop.list()).thenReturn(List.of(held));
    org.mockito.Mockito.when(drop.download(path)).thenReturn(bytes);
    var first =
        new SftpDeliveryRecovery(
            jdbc,
            ingestion,
            manager,
            java.time.Clock.fixed(
                java.time.Instant.parse("2030-01-01T00:00:00Z"), java.time.ZoneOffset.UTC));
    new CtbSftpPull(drop, ingestion, csv, null, first).pull();
    var original = row("sftp:" + path);
    assertThat(original.state()).isEqualTo("COMPLETE");
    int versions =
        jdbc.queryForObject(
            "select count(*) from canonical_invoice_line where invoice_number='INV-WINE'",
            Integer.class);
    var restarted =
        new SftpDeliveryRecovery(
            jdbc,
            ingestion,
            manager,
            java.time.Clock.fixed(
                java.time.Instant.parse("2030-01-01T07:00:00Z"), java.time.ZoneOffset.UTC));
    new CtbSftpPull(drop, ingestion, csv, null, restarted).pullNow();
    assertThat(
            jdbc.queryForObject(
                "select count(*) from raw_record where source_record_ref=?",
                Integer.class,
                "sftp:" + path))
        .isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_invoice_line where invoice_number='INV-WINE'",
                Integer.class))
        .isEqualTo(versions);
    byte[] changed = java.util.Arrays.copyOf(bytes, bytes.length + 1);
    changed[changed.length - 1] = '\n';
    String invoice = "INDEPENDENT-" + UUID.randomUUID();
    byte[] independent =
        ("Invoice,Supplier,Date,StockCode,StockDescription,LineQuantity,LineTotalExTax\n"
                + invoice
                + ",Independent,2026-09-20,SAFE,Beer,1 EACH,12.00\n")
            .getBytes(java.nio.charset.StandardCharsets.UTF_8);
    org.mockito.Mockito.when(drop.list()).thenReturn(List.of(held, other));
    org.mockito.Mockito.when(drop.download(path)).thenReturn(changed);
    org.mockito.Mockito.when(drop.download(otherPath)).thenReturn(independent);
    new CtbSftpPull(drop, ingestion, csv, null, restarted).pull();
    assertThat(
            jdbc.queryForObject(
                "select count(*) from sftp_delivery_recovery where delivery_ref=?",
                Integer.class,
                "sftp:" + path))
        .isEqualTo(2);
    assertThat(recovery.detail(original.id()).delivery().state()).isEqualTo("COMPLETE");
    org.mockito.Mockito.verify(drop).markProcessed(otherPath);
    org.mockito.Mockito.verify(drop, org.mockito.Mockito.times(2)).markProcessed(path);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_invoice where invoice_number=? and superseded_at is null",
                Integer.class,
                invoice))
        .isEqualTo(1);
  }

  @Test
  void retainedImporterRejectsDifferentBytesBeforeParsing() {
    String ref = reference();
    UUID raw =
        ingestion.ingestPush(
            "CTB",
            "ctb-invoices",
            FetchMethod.FILE_EXPORT,
            "text/csv",
            new byte[] {1},
            "UTF-8",
            "ctb-invoices",
            ref);
    assertThatThrownBy(() -> csv.processRetained(new byte[] {2}, raw))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void actualPollerRetainsKnownHoldWhenQualificationAndFailureStageWritesFail() throws Exception {
    byte[] bytes =
        Files.readAllBytes(Path.of("src/test/resources/fixtures/ctb/invoice-identity-hold.csv"));
    String path = UUID.randomUUID() + ".csv";
    var file = new SftpDrop.SftpFile(path, path, bytes.length);
    var drop = org.mockito.Mockito.mock(SftpDrop.class);
    org.mockito.Mockito.when(drop.list()).thenReturn(List.of(file));
    org.mockito.Mockito.when(drop.download(path)).thenReturn(bytes);
    org.mockito.Mockito.doThrow(
            new org.springframework.dao.TransientDataAccessResourceException(
                "Qualification write failed"))
        .when(ingestion)
        .recordQualification(
            org.mockito.ArgumentMatchers.any(UUID.class),
            org.mockito.ArgumentMatchers.eq("INVOICE_IDENTITY_WITHHELD"),
            org.mockito.ArgumentMatchers.anyString());
    org.mockito.Mockito.doThrow(
            new org.springframework.dao.TransientDataAccessResourceException(
                "Failure stage write failed"))
        .when(ingestion)
        .recordStage(
            org.mockito.ArgumentMatchers.any(UUID.class),
            org.mockito.ArgumentMatchers.eq(IngestionStageKind.CANONICALIZED),
            org.mockito.ArgumentMatchers.eq(IngestionStageOutcome.FAILED));
    new CtbSftpPull(drop, ingestion, csv, null, recovery).pull();
    var delivery = row("sftp:" + path);
    assertThat(delivery.state()).isEqualTo("HELD");
    assertThat(delivery.failureType()).isEqualTo("INVOICE_WITHHELD");
    assertThat(delivery.nextEligibleAt()).isNull();
    assertThat(recovery.detail(delivery.id()).holds())
        .containsExactly(
            new SftpDeliveryRecovery.HoldEvidence(
                recovery.detail(delivery.id()).attempts().getFirst().id(),
                1,
                6,
                "INVOICE_IDENTITY_WITHHELD"));
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_failure where ingestion_run_id=? and failure_type='INVOICE_IDENTITY_WITHHELD'",
                Integer.class,
                delivery.childRunId()))
        .isZero();
    new CtbSftpPull(drop, ingestion, csv, null, new SftpDeliveryRecovery(jdbc, ingestion, manager))
        .pullNow();
    assertThat(row("sftp:" + path).attemptCount()).isEqualTo(1);
    org.mockito.Mockito.verify(drop).download(path);
    org.mockito.Mockito.verify(drop, org.mockito.Mockito.never()).markProcessed(path);
  }

  @Test
  void newFileRepeatingHeldOccurrenceIsAcknowledgedWithoutNewFailure() throws Exception {
    byte[] bytes =
        Files.readAllBytes(Path.of("src/test/resources/fixtures/ctb/invoice-identity-hold.csv"));
    String firstPath = UUID.randomUUID() + ".csv";
    String repeatPath = UUID.randomUUID() + ".csv";
    var drop = org.mockito.Mockito.mock(SftpDrop.class);
    org.mockito.Mockito.when(drop.list())
        .thenReturn(List.of(new SftpDrop.SftpFile(firstPath, firstPath, bytes.length)))
        .thenReturn(List.of(new SftpDrop.SftpFile(repeatPath, repeatPath, bytes.length)));
    org.mockito.Mockito.when(drop.download(org.mockito.ArgumentMatchers.anyString()))
        .thenReturn(bytes);
    new CtbSftpPull(drop, ingestion, csv, null, recovery).pull();
    new CtbSftpPull(drop, ingestion, csv, null, recovery).pull();
    var repeat = row("sftp:" + repeatPath);
    assertThat(repeat.state()).isEqualTo("COMPLETE");
    assertThat(repeat.failureType()).isEqualTo("INVOICE_WITHHELD");
    org.mockito.Mockito.verify(drop).markProcessed(firstPath);
    org.mockito.Mockito.verify(drop).markProcessed(repeatPath);
    assertThat(
            jdbc.queryForList(
                "select failure_type from ingestion_failure where ingestion_run_id=?",
                String.class,
                repeat.childRunId()))
        .containsOnly("INVOICE_IDENTITY_WITHHELD");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_failure failure join sftp_delivery_attempt attempt on attempt.parent_poll_run_id=failure.ingestion_run_id where attempt.delivery_id=?",
                Integer.class,
                repeat.id()))
        .isZero();
  }

  private UUID poll() {
    return ingestion.startSftpPoll();
  }

  private String reference() {
    return "sftp:" + UUID.randomUUID() + ".csv";
  }

  private SftpDeliveryRecovery.DeliveryEvidence row(String ref) {
    UUID id =
        jdbc.queryForObject(
            "select id from sftp_delivery_recovery where delivery_ref=?", UUID.class, ref);
    return recovery.detail(id).delivery();
  }

  private SftpDeliveryRecovery.ProcessingResult success() {
    return new SftpDeliveryRecovery.ProcessingResult(0, 0, List.of(), null);
  }
}
