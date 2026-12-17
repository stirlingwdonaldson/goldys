package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.goldys.platform.support.PostgresContainerConfiguration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class UnresolvedConnectorFailuresIntegrationTest {
  private static final Instant OLD = Instant.parse("2010-01-01T00:00:00Z");
  private static final Instant LATEST = Instant.parse("2026-12-03T00:00:00Z");
  @Autowired IngestionService ingestion;
  @Autowired IngestionRunRepository runs;
  @Autowired JdbcTemplate jdbc;

  @Test
  void unrelatedSuccessCannotHideOldFailureAndTimesRemainDistinct() {
    String name = "retained-" + UUID.randomUUID();
    UUID oldest = run("CTB", name, "FAILED", OLD);
    failure(oldest, OLD.plusSeconds(30));
    UUID second = run("CTB", name, "PARTIAL", OLD.plusSeconds(60));
    failure(second, OLD.plusSeconds(90));
    failure(second, OLD.plusSeconds(91));
    run("CTB", name, "SUCCESS", LATEST);
    var health = health("CTB", name);
    assertThat(health.startedAt()).isEqualTo(LATEST);
    assertThat(health.status()).isEqualTo("SUCCESS");
    assertThat(health.failure()).isNull();
    assertThat(health.evidence().unresolvedRuns()).isEqualTo(2);
    assertThat(health.evidence().oldestUnresolvedRunId()).isEqualTo(oldest);
    assertThat(health.evidence().oldestFailureAt()).isEqualTo(OLD.plusSeconds(30));
    assertThat(
            runs.unresolvedNonSftpFailures().stream()
                .filter(e -> e.getConnectorName().equals(name))
                .toList())
        .hasSize(1);
  }

  @Test
  void latestConnectorHealthMatchesIncidentHealthRuns() {
    String name = "light-" + UUID.randomUUID();
    failure(run("CTB", name, "FAILED", OLD), OLD.plusSeconds(1));
    run("CTB", name, "PARTIAL", LATEST);
    run("LIGHTSPEED", "lightspeed-receipt-mapping-scope", "FAILED", LATEST);
    var expected =
        ingestion.connectorHealthRuns().stream()
            .map(
                r ->
                    new com.goldys.platform.semantic.ConnectorHealth(
                        r.sourceSystem(), r.connectorName(), r.startedAt(), r.status()))
            .toList();
    assertThat(ingestion.latestConnectorHealth()).isEqualTo(expected);
  }

  @Test
  void sameConnectorNameInAnotherSourceAndOtherConnectorsStayIsolated() {
    String name = "isolated-" + UUID.randomUUID();
    UUID failed = run("CTB", name, "FAILED", OLD);
    failure(failed, OLD.plusSeconds(1));
    run("LIGHTSPEED", name, "SUCCESS", LATEST);
    run("CTB", name + "-other", "SUCCESS", LATEST);
    assertThat(health("CTB", name).status()).isEqualTo("FAILED");
    assertThat(health("LIGHTSPEED", name).status()).isEqualTo("SUCCESS");
    assertThat(health("CTB", name + "-other").status()).isEqualTo("SUCCESS");
  }

  @Test
  void runningAttemptDoesNotHideFailureOrClaimTheCurrentRunFailed() {
    String name = "running-" + UUID.randomUUID();
    UUID failed = run("OPENTABLE", name, "FAILED", OLD);
    failure(failed, OLD.plusSeconds(1));
    UUID running = run("OPENTABLE", name, "RUNNING", LATEST);
    var health = health("OPENTABLE", name);
    assertThat(health.status()).isEqualTo("RUNNING");
    assertThat(health.startedAt()).isEqualTo(LATEST);
    assertThat(health.evidence().unresolvedRuns()).isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "select status from ingestion_run where id=?", String.class, running))
        .isEqualTo("RUNNING");
  }

  @Test
  void legacyFailureWithoutDetailStillRemainsVisible() {
    String name = "legacy-" + UUID.randomUUID();
    run("CTB", name, "FAILED", OLD);
    run("CTB", name, "NO_NEW_DATA", LATEST);
    var health = health("CTB", name);
    assertThat(health.evidence().oldestFailureAt()).isEqualTo(OLD);
    assertThat(health.evidence().unresolvedRuns()).isEqualTo(1);
  }

  @Test
  void mixedDeliveryEvidenceKeepsActualLatestAttemptStatus() {
    String name = "mixed-" + UUID.randomUUID();
    UUID generic = run("CTB", name, "FAILED", OLD);
    failure(generic, OLD.plusSeconds(1));
    UUID file = run("CTB", name, "FAILED", OLD.plusSeconds(30));
    failure(file, OLD.plusSeconds(31));
    jdbc.update(
        "insert into raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,fetcher_identity,fetched_at,source_record_ref) values (?,?,'CTB','FILE_EXPORT','text/csv',?,?,1,'ctb-invoices',?,'sftp:test-mixed')",
        UUID.randomUUID(),
        file,
        new byte[] {1},
        "0".repeat(64),
        OffsetDateTime.ofInstant(OLD.plusSeconds(30), ZoneOffset.UTC));
    run("CTB", name, "SUCCESS", LATEST);
    assertThat(health("CTB", name).status()).isEqualTo("SUCCESS");
    assertThat(health("CTB", name).evidence().heldDeliveries()).hasSize(1);
    assertThat(health("CTB", name).startedAt()).isEqualTo(LATEST);
  }

  @Test
  void retainedFailurePagesAreBoundedStableAndDoNotExposeDiagnosticContents() throws Exception {
    String name = "paged-" + UUID.randomUUID();
    for (int i = 0; i < 27; i++) {
      UUID id = run("CTB", name, "FAILED", OLD);
      failure(id, OLD.plusSeconds(1));
    }
    run("CTB", name, "SUCCESS", LATEST);
    UUID foreign = run("LIGHTSPEED", name, "FAILED", LATEST);
    failure(foreign, LATEST.plusSeconds(1));
    var first = ingestion.retainedFailureEvidence("CTB", name, 0);
    var second = ingestion.retainedFailureEvidence("CTB", name, 1);
    assertThat(first.items()).hasSize(25);
    assertThat(first.hasMore()).isTrue();
    assertThat(second.items()).hasSize(2);
    assertThat(second.hasMore()).isFalse();
    var ids = new java.util.HashSet<UUID>();
    first.items().forEach(r -> ids.add(r.runId()));
    second.items().forEach(r -> ids.add(r.runId()));
    assertThat(ids).hasSize(27).doesNotContain(foreign);
    assertThat(ingestion.retainedFailureEvidence("CTB", name, 0)).isEqualTo(first);
    assertThat(first.items())
        .allSatisfy(
            r -> {
              assertThat(r.scope()).isEqualTo("UNKNOWN");
              assertThat(r.failureType()).isEqualTo("CONNECTOR_SCHEMA_MISMATCH");
              assertThat(r.failureCount()).isEqualTo(1);
            });
    String json =
        new com.fasterxml.jackson.databind.ObjectMapper()
            .findAndRegisterModules()
            .writeValueAsString(first);
    assertThat(json).doesNotContain("safe test failure", "stackTrace", "payload", "watermark");
    assertThat(ingestion.retainedFailureEvidence("CTB", name, 2).items()).isEmpty();
  }

  @Test
  void retainedFailureEvidenceSanitizesUnexpectedTypesAndOmitsDetails() throws Exception {
    String name = "unsafe-detail-" + UUID.randomUUID();
    UUID id = run("CTB", name, "FAILED", OLD);
    jdbc.update(
        "insert into ingestion_failure(id,ingestion_run_id,source_system,failure_type,detail,stack_trace,occurred_at) values (?,?,'CTB','PRIVATE_TOKEN_ABC123','DO_NOT_EXPOSE','DO_NOT_EXPOSE',?)",
        UUID.randomUUID(),
        id,
        OffsetDateTime.ofInstant(OLD, ZoneOffset.UTC));
    var page = ingestion.retainedFailureEvidence("CTB", name, 0);
    assertThat(page.items().getFirst().failureType()).isEqualTo("UNCLASSIFIED_SOURCE_FAILURE");
    assertThat(
            new com.fasterxml.jackson.databind.ObjectMapper()
                .findAndRegisterModules()
                .writeValueAsString(page))
        .doesNotContain("DO_NOT_EXPOSE", "PRIVATE_TOKEN_ABC123");
  }

  @Test
  void failureEvidenceRejectsUnboundedPagesAndInvalidFilters() {
    assertThatThrownBy(() -> ingestion.retainedFailureEvidence(null, null, -1))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> ingestion.retainedFailureEvidence(null, null, 100001))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> ingestion.retainedFailureEvidence("CTB'", null, 0))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> ingestion.retainedFailureEvidence(null, "x".repeat(129), 0))
        .isInstanceOf(IllegalArgumentException.class);
  }

  private IngestionRunSummary health(String source, String name) {
    return ingestion.connectorHealthRuns().stream()
        .filter(r -> r.sourceSystem().equals(source) && r.connectorName().equals(name))
        .findFirst()
        .orElseThrow();
  }

  private UUID run(String source, String name, String status, Instant at) {
    UUID id = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,?,?,?,?,0,0)",
        id,
        source,
        name,
        status,
        OffsetDateTime.ofInstant(at, ZoneOffset.UTC));
    return id;
  }

  private void failure(UUID run, Instant at) {
    jdbc.update(
        "insert into ingestion_failure(id,ingestion_run_id,source_system,failure_type,detail,occurred_at) select ?,id,source_system,'CONNECTOR_SCHEMA_MISMATCH','safe test failure',? from ingestion_run where id=?",
        UUID.randomUUID(),
        OffsetDateTime.ofInstant(at, ZoneOffset.UTC),
        run);
  }
}
