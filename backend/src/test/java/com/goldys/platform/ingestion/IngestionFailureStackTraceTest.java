package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.support.PostgresContainerConfiguration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class IngestionFailureStackTraceTest {

  @Autowired JdbcTemplate jdbc;
  @Autowired IngestionRunService runs;
  @Autowired IngestionFailureRepository failures;

  @BeforeEach
  void clean() {
    jdbc.update("truncate table ingestion_run, ingestion_failure, raw_record cascade");
  }

  @Test
  void recordsFramesWithoutMessagesOrCauses() {
    UUID runId = runs.start("CTB", "ctb-revenue", null, Instant.now());
    var failure =
        new RuntimeException("arbitrary-private-payload", new RuntimeException("token=SECRET"));
    runs.recordException(runId, "UNEXPECTED", failure, Instant.now());

    IngestionFailure saved = failures.findByIngestionRunIdOrderByOccurredAtAsc(runId).get(0);

    assertThat(saved.stackTrace())
        .contains("IngestionFailureStackTraceTest")
        .doesNotContain("arbitrary-private-payload", "SECRET", "Caused by:");
  }

  @Test
  void preservesTypedEvidenceWithoutReadingExceptionMessages() {
    UUID runId = runs.start("CTB", "ctb-revenue", null, Instant.now());
    UUID rawId = UUID.randomUUID();
    var failure =
        new com.goldys.platform.ingestion.port.ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH",
            "PRIVATE_SOURCE_MARKER token=SECRET",
            null,
            java.util.List.of(rawId));
    runs.recordException(runId, failure.failureType(), failure, Instant.now());
    var saved = failures.findByIngestionRunIdOrderByOccurredAtAsc(runId).getFirst();
    assertThat(saved.detail())
        .contains(rawId.toString(), "inspect authorized retained evidence")
        .doesNotContain("PRIVATE_SOURCE_MARKER", "SECRET");
  }

  @Test
  void directStringCaptureCannotPersistFreeTextOrSerializedExceptions() {
    UUID runId = runs.start("CTB", "ctb-revenue", null, Instant.now());
    runs.recordFailure(
        runId,
        "AUTH_FAILED",
        "arbitrary private payload",
        "RuntimeException: token=SECRET\nCaused by: private payload",
        Instant.now());
    var saved = failures.findByIngestionRunIdOrderByOccurredAtAsc(runId).getFirst();
    assertThat(saved.detail()).isEqualTo(IngestionDiagnostics.detail("AUTH_FAILED"));
    assertThat(saved.stackTrace()).isNull();
    runs.complete(runId, null, Instant.now());
  }
}
