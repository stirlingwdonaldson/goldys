package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.support.PostgresContainerConfiguration;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class LastCleanDatasetPullIntegrationTest {
  private static final String DATASET = "ctb-invoices-ajax";

  @Autowired JdbcTemplate jdbc;
  @Autowired IngestionDayActivity activity;

  @Test
  void onlyRunsWhoseDatasetPullDidNotFailCount() {
    String connector = "clean-pull-" + UUID.randomUUID();
    Instant day1 = Instant.parse("2026-12-01T03:00:00Z");
    Instant day2 = Instant.parse("2026-12-02T03:00:00Z");
    run(connector, "SUCCESS", day1, true);
    // Another dataset failed: the invoice pull itself was clean.
    failure(run(connector, "PARTIAL", day2, true), "[{\"scope\":\"ctb-stocks\"}]", false);
    // The invoice dataset failed.
    failure(
        run(connector, "PARTIAL", day2.plusSeconds(86_400), true),
        "[{\"scope\":\"" + DATASET + "\"}]",
        false);
    // A failure that names no dataset cannot be cleared for invoices.
    failure(run(connector, "PARTIAL", day2.plusSeconds(2 * 86_400), true), null, false);
    run(connector, "FAILED", day2.plusSeconds(3 * 86_400), true);
    run(connector, "RUNNING", day2.plusSeconds(4 * 86_400), false);

    assertThat(activity.lastCleanDatasetPull("CTB", connector, DATASET)).contains(day2);
    assertThat(activity.lastCleanDatasetPull("CTB", "never-ran-" + connector, DATASET)).isEmpty();
  }

  @Test
  void diagnosticNotesDoNotBlockAPull() {
    String connector = "clean-pull-" + UUID.randomUUID();
    Instant at = Instant.parse("2026-12-03T03:00:00Z");
    failure(run(connector, "SUCCESS", at, true), null, true);

    assertThat(activity.lastCleanDatasetPull("CTB", connector, DATASET)).contains(at);
  }

  private UUID run(String connector, String status, Instant startedAt, boolean completed) {
    UUID id = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,completed_at,"
            + "fetched_count,persisted_count) values (?,'CTB',?,?,?,?,1,1)",
        id,
        connector,
        status,
        Timestamp.from(startedAt),
        completed ? Timestamp.from(startedAt.plusSeconds(60)) : null);
    return id;
  }

  private void failure(UUID run, String scopes, boolean note) {
    jdbc.update(
        "insert into ingestion_failure(id,ingestion_run_id,source_system,failure_type,detail,"
            + "occurred_at,note,failure_scopes) values (?,?,'CTB','CONNECTOR_TRUNCATED','test',now(),?,?::jsonb)",
        UUID.randomUUID(),
        run,
        note,
        scopes);
  }
}
