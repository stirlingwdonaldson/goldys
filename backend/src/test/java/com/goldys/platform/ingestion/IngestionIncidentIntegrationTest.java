package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.*;

import com.goldys.platform.auth.*;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class IngestionIncidentIntegrationTest {
  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  @Autowired IngestionService ingestion;
  @Autowired IngestionIncidentService incidents;
  @Autowired JdbcTemplate jdbc;

  @Test
  void qualifiedProcessingIsSuccessfulAndKeepsItsNote() {
    String name = "qualified-" + UUID.randomUUID();
    UUID raw = capture(name, new byte[] {1});
    ingestion.recordProcessingStage(raw, IngestionStageKind.PARSED, IngestionStageOutcome.SUCCESS);
    ingestion.recordProcessingStage(
        raw, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS);
    ingestion.recordQualification(
        raw,
        "SALE_ITEM_METADATA_UNOBSERVED",
        "2165 lines without receipt numbers; 0 without staff names");
    var health = health(name);
    assertThat(health.status()).isEqualTo("SUCCESS");
    assertThat(health.evidence().recordedStatus()).isEqualTo("SUCCESS");
    assertThat(health.evidence().qualifications())
        .singleElement()
        .satisfies(q -> assertThat(q.message()).contains("2165"));
    assertThat(health.evidence().unresolvedRuns()).isZero();
    var evidence = incidents.evidence(OWNER, run(raw));
    assertThat(evidence.recordedStatus()).isEqualTo("SUCCESS");
    assertThat(evidence.stages())
        .extracting(IngestionIncidentService.StageEvidence::dataset)
        .containsOnly(name);
    assertThat(evidence.rawRecords().getFirst().fetcherIdentity()).isEqualTo(name);
    assertThat(evidence.failures())
        .singleElement()
        .satisfies(
            failure -> {
              assertThat(failure.type()).isEqualTo("SALE_ITEM_METADATA_UNOBSERVED");
              assertThat(failure.scopes()).isEmpty();
            });
  }

  @Test
  void samePayloadRecoveryClosesTheIncidentAutomaticallyButUnrelatedBytesDoNot() {
    String name = "proof-" + UUID.randomUUID();
    UUID failed = capture(name, new byte[] {1});
    ingestion.recordProcessingStage(
        failed, IngestionStageKind.PARSED, IngestionStageOutcome.FAILED);
    UUID unrelated = capture(name, new byte[] {2});
    ingestion.recordProcessingStage(
        unrelated, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS);
    assertThatThrownBy(
            () -> incidents.resolve(OWNER, UUID.randomUUID(), run(failed), run(unrelated)))
        .isInstanceOf(IllegalArgumentException.class);
    assertThat(health(name).evidence().unresolvedRuns()).isEqualTo(1);
    UUID recovery = capture(name, new byte[] {1});
    assertThatThrownBy(
            () -> incidents.resolve(OWNER, UUID.randomUUID(), run(failed), run(recovery)))
        .isInstanceOf(IllegalArgumentException.class);
    ingestion.recordProcessingStage(
        recovery, IngestionStageKind.PARSED, IngestionStageOutcome.SUCCESS);
    ingestion.recordProcessingStage(
        recovery, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS);
    assertThat(health(name).evidence().unresolvedRuns()).isZero();
    assertThat(
            jdbc.queryForMap(
                "select basis,automatic,actor_id from ingestion_incident_resolution where failed_run_id=?",
                run(failed)))
        .containsEntry("basis", "BYTE_IDENTITY")
        .containsEntry("automatic", true)
        .containsEntry("actor_id", null);
    incidents.resolve(OWNER, UUID.randomUUID(), run(failed), run(recovery));
    var evidence = incidents.evidence(OWNER, run(failed));
    assertThat(evidence.recoveryRunId()).isEqualTo(run(recovery));
    assertThat(evidence.recordedStatus()).isEqualTo("PARTIAL");
    assertThat(evidence.reasons())
        .singleElement()
        .satisfies(
            r -> {
              assertThat(r.type()).isEqualTo("PROCESSING_PARSED_FAILED");
              assertThat(r.failureClass()).isEqualTo("RECOVERABLE");
            });
  }

  @Test
  void aMatchingDigestAndLengthWithDifferentBytesIsNotARecovery() {
    String name = "digest-" + UUID.randomUUID();
    UUID failed = capture(name, new byte[] {1});
    ingestion.recordProcessingStage(
        failed, IngestionStageKind.PARSED, IngestionStageOutcome.FAILED);
    var original =
        jdbc.queryForMap(
            "select payload_sha256,fetcher_identity,source_system from raw_record where id=?",
            failed);
    UUID sameBytes = forgedRecovery(name, original, new byte[] {1});
    UUID otherBytes = forgedRecovery(name, original, new byte[] {2});
    assertThat(incidents.recoveryCandidates(OWNER, run(failed), null, 100).candidates())
        .extracting(IngestionIncidentService.RecoveryCandidate::recoveryRunId)
        .containsExactly(sameBytes)
        .doesNotContain(otherBytes);
  }

  private UUID forgedRecovery(String name, java.util.Map<String, Object> original, byte[] bytes) {
    UUID run = UUID.randomUUID();
    jdbc.update(
        """
        insert into ingestion_run(id,source_system,connector_name,status,started_at,completed_at,
          fetched_count,persisted_count)
        values (?,?,?,'SUCCESS',now()+interval '1 minute',now()+interval '2 minutes',1,1)
        """,
        run,
        original.get("source_system"),
        name);
    jdbc.update(
        """
        insert into raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,
          payload_sha256,payload_byte_length,fetcher_identity,fetched_at)
        values (?,?,?,'MANUAL','text/csv',?,?,?,?,now())
        """,
        UUID.randomUUID(),
        run,
        original.get("source_system"),
        bytes,
        original.get("payload_sha256"),
        bytes.length,
        original.get("fetcher_identity"));
    for (String stage : new String[] {"PARSED", "CANONICALIZED"})
      jdbc.update(
          "insert into ingestion_stage(id,ingestion_run_id,source_system,dataset,stage,outcome,occurred_at) values (?,?,?,?,?,'SUCCESS',now())",
          UUID.randomUUID(),
          run,
          original.get("source_system"),
          name,
          stage);
    return run;
  }

  @Test
  void aLaterCleanRunOfTheSamePullConnectorAndDayClosesAnInterruptedRun() {
    var day = java.time.Instant.parse("2098-03-04T01:00:00Z");
    UUID interrupted = pullRun("tanda-api", "FAILED", day, null);
    failure(interrupted, "RUN_INTERRUPTED");
    UUID otherDay = pullRun("tanda-api", "SUCCESS", day.plusSeconds(86_400), null);
    assertThatThrownBy(() -> incidents.resolve(OWNER, UUID.randomUUID(), interrupted, otherDay))
        .isInstanceOf(IllegalArgumentException.class);
    UUID otherScope = pullRun("tanda-api", "SUCCESS", day.plusSeconds(60), "window-b");
    assertThatThrownBy(() -> incidents.resolve(OWNER, UUID.randomUUID(), interrupted, otherScope))
        .isInstanceOf(IllegalArgumentException.class);
    UUID sameDay = pullRun("tanda-api", "SUCCESS", day.plusSeconds(120), null);
    assertThat(incidents.recoveryCandidates(OWNER, interrupted, null, 10).candidates())
        .extracting(IngestionIncidentService.RecoveryCandidate::recoveryRunId)
        .containsExactly(sameDay);
    incidents.resolve(OWNER, UUID.randomUUID(), interrupted, sameDay);
    assertThat(
            jdbc.queryForObject(
                "select basis from ingestion_incident_resolution where failed_run_id=?",
                String.class,
                interrupted))
        .isEqualTo("COVERAGE");
  }

  @Test
  void aSuccessWithOnlyAReceiptEvidenceNoteStillCoversTheDay() {
    var day = java.time.Instant.parse("2098-03-05T01:00:00Z");
    UUID interrupted = pullRun("tanda-api", "FAILED", day, null);
    failure(interrupted, "RUN_INTERRUPTED");
    UUID sameDay = pullRun("tanda-api", "SUCCESS", day.plusSeconds(120), null);
    note(sameDay, "RECEIPT_EVIDENCE_UNVERIFIED");
    assertThat(incidents.recoveryCandidates(OWNER, interrupted, null, 10).candidates())
        .extracting(IngestionIncidentService.RecoveryCandidate::recoveryRunId)
        .containsExactly(sameDay);
  }

  @Test
  void coverageNeverClosesSchemaFailuresOrPushConnectors() {
    var day = java.time.Instant.parse("2098-03-05T01:00:00Z");
    UUID schema = pullRun("ctb-detail-backfill", "FAILED", day, "2098-01");
    failure(schema, "CONNECTOR_SCHEMA_MISMATCH");
    UUID later = pullRun("ctb-detail-backfill", "SUCCESS", day.plusSeconds(60), "2098-01");
    assertThatThrownBy(() -> incidents.resolve(OWNER, UUID.randomUUID(), schema, later))
        .isInstanceOf(IllegalArgumentException.class);
    String pushConnector = "coverage-push-" + UUID.randomUUID();
    UUID push = pullRun(pushConnector, "FAILED", day, null);
    failure(push, "RUN_INTERRUPTED");
    UUID pushLater = pullRun(pushConnector, "SUCCESS", day.plusSeconds(60), null);
    assertThatThrownBy(() -> incidents.resolve(OWNER, UUID.randomUUID(), push, pushLater))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Autowired IngestionRunService runService;

  @Test
  void aSuccessfulPullRunClosesTheSameDaysTransportFailuresWhenItCompletes() {
    var now = java.time.Instant.now();
    UUID fetchFailed = runService.start("TANDA", "tanda-api", "auto-" + now, now);
    runService.recordException(fetchFailed, "CONNECTOR_FETCH_FAILED", null, now);
    runService.complete(fetchFailed, null, now);
    UUID later = runService.start("TANDA", "tanda-api", "auto-" + now, now.plusMillis(5));
    runService.recordFetched(later);
    jdbc.update("update ingestion_run set persisted_count=1 where id=?", later);
    assertThat(runService.complete(later, null, now.plusMillis(10)))
        .isEqualTo(IngestionStatus.SUCCESS);
    assertThat(
            jdbc.queryForMap(
                "select recovery_run_id,basis,automatic from ingestion_incident_resolution where failed_run_id=?",
                fetchFailed))
        .containsEntry("recovery_run_id", later)
        .containsEntry("basis", "COVERAGE")
        .containsEntry("automatic", true);
  }

  @Test
  void aHeldOrTruncatedSuccessNeverCoversAnEarlierGap() {
    var day = java.time.Instant.parse("2098-03-06T01:00:00Z");
    for (String review :
        java.util.List.of(
            "TANDA_PUBLICATION_HELD",
            "CTB_REVENUE_CAPTURE_HELD",
            "INVENTORY_PARENT_CAPTURE_HELD",
            "CONNECTOR_TRUNCATED")) {
      String watermark = "held-" + review;
      UUID interrupted = pullRun("tanda-api", "FAILED", day, watermark);
      failure(interrupted, "RUN_INTERRUPTED");
      UUID held = pullRun("tanda-api", "SUCCESS", day.plusSeconds(60), watermark);
      note(held, review);
      assertThat(incidents.recoveryCandidates(OWNER, interrupted, null, 10).candidates())
          .as(review)
          .isEmpty();
      assertThatThrownBy(() -> incidents.resolve(OWNER, UUID.randomUUID(), interrupted, held))
          .as(review)
          .isInstanceOf(IllegalArgumentException.class);
    }
    UUID interrupted = pullRun("tanda-api", "FAILED", day, "false-flag");
    failure(interrupted, "RUN_INTERRUPTED");
    UUID flagged = pullRun("tanda-api", "SUCCESS", day.plusSeconds(60), "false-flag");
    note(flagged, "PARENT_IMPORT_FAILED");
    incidents.resolve(OWNER, UUID.randomUUID(), interrupted, flagged);
    assertThat(
            jdbc.queryForObject(
                "select basis from ingestion_incident_resolution where failed_run_id=?",
                String.class,
                interrupted))
        .isEqualTo("COVERAGE");
  }

  @Test
  void aCompletedSuccessWithAPublicationHoldLeavesTheEarlierFailureOpen() {
    var now = java.time.Instant.now();
    UUID fetchFailed = runService.start("TANDA", "tanda-api", "held-" + now, now);
    runService.recordException(fetchFailed, "CONNECTOR_FETCH_FAILED", null, now);
    runService.complete(fetchFailed, null, now);
    UUID held = runService.start("TANDA", "tanda-api", "held-" + now, now.plusMillis(5));
    runService.recordFetched(held);
    runService.recordQualification(held, "TANDA_PUBLICATION_HELD", "held", now.plusMillis(6));
    jdbc.update("update ingestion_run set persisted_count=1 where id=?", held);
    assertThat(runService.complete(held, null, now.plusMillis(10)))
        .isEqualTo(IngestionStatus.SUCCESS);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_incident_resolution where failed_run_id=?",
                Integer.class,
                fetchFailed))
        .isZero();
  }

  private void note(UUID run, String type) {
    jdbc.update(
        "insert into ingestion_failure(id,ingestion_run_id,source_system,failure_type,detail,occurred_at,note) values (?,?,'COVERAGE_TEST',?,'test',now(),true)",
        UUID.randomUUID(),
        run,
        type);
  }

  private UUID pullRun(String connector, String status, java.time.Instant at, String watermark) {
    UUID id = UUID.randomUUID();
    jdbc.update(
        """
        insert into ingestion_run(id,source_system,connector_name,status,started_at,completed_at,
          input_watermark,fetched_count,persisted_count)
        values (?,'COVERAGE_TEST',?,?,?,?,?,1,1)
        """,
        id,
        connector,
        status,
        java.sql.Timestamp.from(at),
        java.sql.Timestamp.from(at.plusSeconds(10)),
        watermark);
    return id;
  }

  private void failure(UUID run, String type) {
    jdbc.update(
        "insert into ingestion_failure(id,ingestion_run_id,source_system,failure_type,detail,occurred_at) values (?,?,'COVERAGE_TEST',?,'test',now())",
        UUID.randomUUID(),
        run,
        type);
  }

  @Test
  void canonicalizationCannotResolveAnEnrichmentFailure() {
    String name = "enrichment-" + UUID.randomUUID();
    UUID failed = capture(name, new byte[] {9});
    ingestion.recordProcessingStage(
        failed, IngestionStageKind.ENRICHED, IngestionStageOutcome.FAILED);
    UUID recovery = capture(name, new byte[] {9});
    ingestion.recordProcessingStage(
        recovery, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS);
    assertThatThrownBy(
            () -> incidents.resolve(OWNER, UUID.randomUUID(), run(failed), run(recovery)))
        .isInstanceOf(IllegalArgumentException.class);
    ingestion.recordProcessingStage(
        recovery, IngestionStageKind.ENRICHED, IngestionStageOutcome.SUCCESS);
    incidents.resolve(OWNER, UUID.randomUUID(), run(failed), run(recovery));
    assertThat(health(name).evidence().unresolvedRuns()).isZero();
  }

  @Test
  void distinctBytesAtOneSftpPathRemainVisibleAndExplicitCrossPathRecoveryIsHonoured() {
    String ref = "sftp:" + UUID.randomUUID();
    UUID first = sftp(ref, new byte[] {1});
    ingestion.recordStage(first, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.FAILED);
    UUID second = sftp(ref, new byte[] {2});
    ingestion.recordStage(second, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.FAILED);
    assertThat(ingestion.outstandingSftpRuns())
        .extracting(r -> r.evidence().runId())
        .contains(run(first), run(second));
    UUID recovered = sftp(ref + "-new", new byte[] {1});
    ingestion.recordStage(
        recovered, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS);
    incidents.resolve(OWNER, UUID.randomUUID(), run(first), run(recovered));
    assertThat(ingestion.outstandingSftpRuns())
        .extracting(r -> r.evidence().runId())
        .contains(run(second))
        .doesNotContain(run(first));
  }

  private UUID sftp(String ref, byte[] bytes) {
    return ingestion.ingestPush(
        "CTB",
        "ctb-invoices",
        FetchMethod.FILE_EXPORT,
        "text/csv",
        bytes,
        "UTF-8",
        "ctb-invoices",
        ref);
  }

  @Test
  void repeatedLegacyInvoiceBytesDoNotBecomeDistinctMissingDeliveries() {
    byte[] bytes = UUID.randomUUID().toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
    for (int i = 0; i < 3; i++) {
      UUID raw =
          ingestion.ingestPushForProcessing(
              "CTB",
              "ctb-invoices",
              FetchMethod.FILE_EXPORT,
              "text/csv",
              bytes,
              "UTF-8",
              "ctb-invoices");
      ingestion.recordProcessingStage(
          raw, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.FAILED);
    }
    var before = health("ctb-invoices").evidence().unresolvedRuns();
    UUID delivery = sftp("sftp:" + UUID.randomUUID(), bytes);
    ingestion.recordStage(delivery, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.FAILED);
    assertThat(health("ctb-invoices").evidence().unresolvedRuns()).isEqualTo(before - 1);
    assertThat(health("ctb-invoices").evidence().heldDeliveries())
        .anyMatch(h -> h.runId().equals(run(delivery)));
  }

  @Test
  void repeatedFailedDeliveryOfAnyConnectorCountsOnce() {
    String connector = "repeat-" + UUID.randomUUID();
    byte[] bytes = UUID.randomUUID().toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
    for (int i = 0; i < 3; i++) {
      UUID raw =
          ingestion.ingestPushForProcessing(
              "LIGHTSPEED",
              connector,
              FetchMethod.FILE_EXPORT,
              "text/csv",
              bytes,
              "UTF-8",
              connector);
      ingestion.recordProcessingStage(raw, IngestionStageKind.PARSED, IngestionStageOutcome.FAILED);
    }
    assertThat(health(connector).evidence().unresolvedRuns()).isEqualTo(1);
  }

  @Test
  void companionEvidenceIsLinkedButNotAnIndependentConnector() {
    UUID parent = capture("lightspeed-receipt-mapping", new byte[] {3});
    UUID companion = capture("lightspeed-receipt-mapping-scope", new byte[] {4});
    ingestion.linkCompanion(companion, parent);
    assertThat(incidents.evidence(OWNER, run(parent)).companionRunIds())
        .containsExactly(run(companion));
    assertThat(incidents.evidence(OWNER, run(companion)).rawRecords().getFirst().parentRawId())
        .isEqualTo(parent);
    assertThat(ingestion.connectorHealthRuns())
        .noneMatch(r -> r.connectorName().equals("lightspeed-receipt-mapping-scope"));
  }

  @Test
  void deferredAcquisitionIsNoNewProcessingAndCannotResolveIncidents() {
    UUID poll = ingestion.startSftpPoll();
    ingestion.recordSftpAcquired(poll);
    ingestion.recordSftpDeferred(poll);
    ingestion.completeSftpPoll(poll);
    var evidence = incidents.evidence(OWNER, poll);
    assertThat(evidence.recordedStatus()).isEqualTo("NO_NEW_DATA");
    assertThat(evidence.acquired()).isEqualTo(1);
    assertThat(evidence.deferred()).isEqualTo(1);
    assertThat(evidence.processed()).isZero();
  }

  @Test
  void legacyPollCountersRemainMissing() {
    UUID id = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,'CTB','ctb-sftp','SUCCESS',now(),1,0)",
        id);
    var evidence = incidents.evidence(OWNER, id);
    assertThat(evidence.processed()).isNull();
    assertThat(evidence.deferred()).isNull();
  }

  @Test
  void nonOwnerCannotResolveOrReadWithoutPermission() {
    var staff = new UserRole(new DepartmentCode("FOH"), new SeniorityCode("STAFF"));
    assertThatThrownBy(
            () -> incidents.resolve(staff, UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID()))
        .isInstanceOf(com.goldys.platform.auth.AccessDeniedException.class);
    assertThatThrownBy(() -> incidents.evidence(staff, UUID.randomUUID()))
        .isInstanceOf(com.goldys.platform.auth.AccessDeniedException.class);
  }

  private UUID capture(String name, byte[] bytes) {
    return ingestion.ingestPushForProcessing(
        "LIGHTSPEED", name, FetchMethod.MANUAL, "text/csv", bytes, "UTF-8", name);
  }

  @Test
  void failureInventoryPagesPastOneHundredAndRetainsNoPayloadFailures() {
    var cutoff = java.time.Instant.parse("1900-01-02T00:00:00Z");
    var expected = new java.util.HashSet<UUID>();
    for (int i = 0; i < 103; i++) {
      UUID id = UUID.randomUUID();
      expected.add(id);
      jdbc.update(
          """
          insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count)
          values (?,'CTB','inventory-test','FAILED',?,0,0)
          """,
          id,
          java.sql.Timestamp.from(cutoff.minusSeconds(1)));
    }
    var observed = new java.util.HashSet<UUID>();
    UUID after = null;
    int pages = 0;
    do {
      var page = incidents.failedRuns(OWNER, cutoff, after, 17);
      assertThat(page.through()).isEqualTo(cutoff);
      assertThat(page.runs()).hasSizeLessThanOrEqualTo(17);
      for (var row : page.runs()) {
        assertThat(observed.add(row.runId())).isTrue();
        assertThat(row.rawRecords()).isZero();
      }
      after = page.nextAfter();
      assertThat(++pages).isLessThan(10);
    } while (after != null);
    assertThat(observed).containsExactlyInAnyOrderElementsOf(expected);
  }

  @Test
  void recoveryDiscoveryUsesResolutionProofAndPagesAllCandidates() {
    String name = "discover-" + UUID.randomUUID();
    UUID original = capture(name, new byte[] {11});
    ingestion.recordProcessingStage(
        original, IngestionStageKind.PARSED, IngestionStageOutcome.FAILED);
    UUID wrongBytes = capture(name, new byte[] {12});
    ingestion.recordProcessingStage(
        wrongBytes, IngestionStageKind.PARSED, IngestionStageOutcome.SUCCESS);
    ingestion.recordProcessingStage(
        wrongBytes, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS);
    UUID missingStage = capture(name, new byte[] {11});
    ingestion.recordProcessingStage(
        missingStage, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS);
    UUID held = capture(name, new byte[] {11});
    ingestion.recordProcessingStage(held, IngestionStageKind.PARSED, IngestionStageOutcome.SUCCESS);
    ingestion.recordProcessingStage(
        held, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.FAILED);
    var expected = new java.util.HashSet<UUID>();
    for (int i = 0; i < 3; i++) {
      UUID recovered = capture(name, new byte[] {11});
      ingestion.recordProcessingStage(
          recovered, IngestionStageKind.PARSED, IngestionStageOutcome.SUCCESS);
      ingestion.recordProcessingStage(
          recovered, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS);
      expected.add(run(recovered));
    }
    var observed = new java.util.HashSet<UUID>();
    UUID after = null;
    do {
      var page = incidents.recoveryCandidates(OWNER, run(original), after, 2);
      for (var candidate : page.candidates()) {
        assertThat(candidate.failedRawId()).isEqualTo(original);
        assertThat(observed.add(candidate.recoveryRunId())).isTrue();
        assertThat(run(candidate.recoveryRawId())).isEqualTo(candidate.recoveryRunId());
      }
      after = page.nextAfter();
    } while (after != null);
    assertThat(observed).containsExactlyInAnyOrderElementsOf(expected);
    UUID closedBy = incidents.evidence(OWNER, run(original)).recoveryRunId();
    assertThat(closedBy).isIn(expected);
    incidents.resolve(OWNER, UUID.randomUUID(), run(original), observed.iterator().next());
    assertThat(incidents.evidence(OWNER, run(original)).recoveryRunId()).isEqualTo(closedBy);
    assertThat(incidents.evidence(OWNER, run(original)).recordedStatus()).isEqualTo("PARTIAL");
  }

  @Test
  void discoveryEnforcesPermissionsAndBounds() {
    var staff = new UserRole(new DepartmentCode("FOH"), new SeniorityCode("STAFF"));
    assertThatThrownBy(() -> incidents.failedRuns(staff, java.time.Instant.now(), null, 10))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> incidents.recoveryCandidates(staff, UUID.randomUUID(), null, 10))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> incidents.failedRuns(OWNER, null, null, 10))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> incidents.failedRuns(OWNER, java.time.Instant.now(), null, 101))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> incidents.recoveryCandidates(OWNER, UUID.randomUUID(), null, 0))
        .isInstanceOf(IllegalArgumentException.class);
  }

  private UUID run(UUID raw) {
    return jdbc.queryForObject(
        "select ingestion_run_id from raw_record where id=?", UUID.class, raw);
  }

  private IngestionRunSummary health(String name) {
    return ingestion.connectorHealthRuns().stream()
        .filter(r -> r.connectorName().equals(name))
        .findFirst()
        .orElseThrow();
  }
}
