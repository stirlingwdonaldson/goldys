package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.*;

import com.goldys.platform.support.PostgresContainerConfiguration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest(properties = {"tanda.sync-enabled=false", "app.scheduling.ctb.enabled=false"})
@Import({
  PostgresContainerConfiguration.class,
  ScheduledAdmissionIntegrationTest.RejectedExecutor.class
})
class ScheduledAdmissionIntegrationTest {
  @TestConfiguration
  static class RejectedExecutor {
    @Bean("applicationTaskExecutor")
    ControlledExecutor executor() {
      return new ControlledExecutor();
    }
  }

  static class ControlledExecutor implements TaskExecutor {
    private boolean reject;

    public void execute(Runnable task) {
      if (reject) throw new TaskRejectedException("private executor detail");
      task.run();
    }
  }

  @Autowired IngestionService ingestion;
  @Autowired IngestionRunService runs;
  @Autowired JdbcTemplate jdbc;
  @Autowired ControlledExecutor executor;

  @Test
  void executorRejectionThroughSchedulerLeavesLinkedFailedRunAndNoRunningOrphan() {
    Instant before = Instant.now();
    executor.reject = true;
    try {
      new TandaScheduledPull(ingestion).onReady();
    } finally {
      executor.reject = false;
    }
    var row =
        jdbc.queryForMap(
            """
        SELECT e.run_id,e.decision,e.trigger_kind,r.status,f.failure_type
        FROM scheduled_admission_event e JOIN ingestion_run r ON r.id=e.run_id
        JOIN ingestion_failure f ON f.ingestion_run_id=r.id
        WHERE r.source_system='TANDA' AND e.observed_at>=? ORDER BY e.observed_at DESC LIMIT 1
        """,
            java.sql.Timestamp.from(before));
    assertThat(row)
        .containsEntry("decision", "ADMITTED")
        .containsEntry("trigger_kind", "STARTUP")
        .containsEntry("status", "FAILED")
        .containsEntry("failure_type", "EXECUTOR_REJECTED");
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM ingestion_run WHERE source_system='TANDA' AND status='RUNNING' AND started_at>=?",
                Long.class,
                java.sql.Timestamp.from(before)))
        .isZero();
  }

  @Test
  void throwingCompletionCallbackCannotRollBackExecutorRejectionOutcome() {
    Instant before = Instant.now();
    executor.reject = true;
    try {
      ingestion.runScheduledConnector(
          "TANDA",
          ScheduledAdmissionAccounting.Schedule.TANDA_PULL,
          ScheduledAdmissionAccounting.Trigger.CRON,
          status -> {
            throw new IllegalStateException("private callback detail");
          });
    } finally {
      executor.reject = false;
    }
    assertThat(
            jdbc.queryForMap(
                """
        SELECT e.decision,r.status FROM scheduled_admission_event e
        JOIN ingestion_run r ON r.id=e.run_id
        WHERE e.observed_at>=? ORDER BY e.observed_at DESC LIMIT 1
        """,
                java.sql.Timestamp.from(before)))
        .containsEntry("decision", "ADMITTED")
        .containsEntry("status", "FAILED");
  }

  @Test
  void overlapThroughSchedulerLinksExistingRunInsteadOfClaimingNewAttempt() {
    UUID active = runs.start("TANDA", "tanda-api", null, Instant.now());
    try {
      Instant before = Instant.now();
      new TandaScheduledPull(ingestion).onReady();
      assertThat(
              jdbc.queryForMap(
                  "SELECT run_id,decision FROM scheduled_admission_event WHERE observed_at>=? ORDER BY observed_at DESC LIMIT 1",
                  java.sql.Timestamp.from(before)))
          .containsEntry("run_id", active)
          .containsEntry("decision", "OVERLAP");
      assertThat(
              jdbc.queryForObject(
                  "SELECT count(*) FROM ingestion_run WHERE source_system='TANDA' AND connector_name='tanda-api' AND status='RUNNING'",
                  Long.class))
          .isEqualTo(1);
    } finally {
      runs.complete(active, null, Instant.now());
    }
  }
}
