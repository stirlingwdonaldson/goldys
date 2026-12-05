package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.support.PostgresContainerConfiguration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class IngestionFailureDetailTest {

  @Autowired IngestionRunService runs;
  @Autowired IngestionService ingestion;

  @Test
  void latestRunPerSourceCarriesTheLatestFailureDetail() {
    String source = "DETAIL_" + UUID.randomUUID();
    UUID runId = runs.start(source, "ctb-revenue", null, Instant.now());
    runs.recordFailure(
        runId, "AUTH_FAILED", "arbitrary-secret payload=private", null, Instant.now());
    runs.complete(runId, null, Instant.now());

    IngestionRunSummary summary =
        ingestion.latestRunPerSource().stream()
            .filter(run -> run.sourceSystem().equals(source))
            .findFirst()
            .orElseThrow();

    assertThat(summary.failure()).isNotNull();
    assertThat(summary.failure().type()).isEqualTo("AUTH_FAILED");
    assertThat(summary.failure().message()).isEqualTo(IngestionDiagnostics.detail("AUTH_FAILED"));
    assertThat(summary.failure().at()).isNotNull();
  }

  @Test
  void latestRunPerSourceHasNullFailureForASuccessfulRun() {
    String source = "DETAIL_" + UUID.randomUUID();
    UUID runId = runs.start(source, "ctb-revenue", null, Instant.now());
    runs.recordFetched(runId);
    runs.complete(runId, null, Instant.now());

    IngestionRunSummary summary =
        ingestion.latestRunPerSource().stream()
            .filter(run -> run.sourceSystem().equals(source))
            .findFirst()
            .orElseThrow();

    assertThat(summary.failure()).isNull();
  }
}
