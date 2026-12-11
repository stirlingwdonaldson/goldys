package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.support.PostgresContainerConfiguration;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class CtbScheduledPullEvidenceIntegrationTest {
  @Autowired JdbcTemplate jdbc;
  private final List<UUID> runs = new ArrayList<>();

  @AfterEach
  void removeRuns() {
    for (UUID run : runs) {
      jdbc.update("delete from ingestion_failure where ingestion_run_id=?", run);
      jdbc.update("delete from ingestion_run where id=?", run);
    }
  }

  @Test
  void theLatestTransportFailureOfTheDayIsRetryableIncludingAFailedScope() {
    UUID outage = run("FAILED", 0, 1);
    failure(outage, "CONNECTOR_FETCH_FAILED", "[]");
    assertThat(retryable()).isTrue();
    failure(outage, "CONNECTOR_AUTH_FAILED", "[]");
    assertThat(retryable()).isFalse();
    UUID unscopedPartial = run("PARTIAL", 3, 2);
    failure(unscopedPartial, "CONNECTOR_FETCH_FAILED", "[]");
    assertThat(retryable()).isFalse();
    UUID scopedPartial = run("PARTIAL", 3, 3);
    failure(
        scopedPartial,
        "CONNECTOR_FETCH_FAILED",
        "[{\"scope\":\"stocktakes\",\"failureType\":\"CONNECTOR_FETCH_FAILED\",\"retainedRawIds\":[]}]");
    assertThat(retryable()).isTrue();
    assertThat(retryableSince(Instant.parse("2099-12-11T00:00:00Z"))).isFalse();
  }

  private boolean retryable() {
    return retryableSince(Instant.parse("2099-12-10T00:00:00Z"));
  }

  private boolean retryableSince(Instant since) {
    return jdbc.queryForObject(
        CtbScheduledPull.RETRYABLE_TRANSPORT_FAILURE, Boolean.class, Timestamp.from(since));
  }

  private UUID run(String status, int persisted, int minutes) {
    UUID id = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,'CTB','ctb-revenue',?,?,?,?)",
        id,
        status,
        Timestamp.from(Instant.parse("2099-12-10T17:00:00Z").plusSeconds(60L * minutes)),
        persisted,
        persisted);
    runs.add(id);
    return id;
  }

  private void failure(UUID run, String type, String scopes) {
    jdbc.update(
        "insert into ingestion_failure(id,ingestion_run_id,source_system,failure_type,detail,occurred_at,failure_scopes) values (?,?,'CTB',?,'test',now(),cast(? as jsonb))",
        UUID.randomUUID(),
        run,
        type,
        scopes);
  }
}
