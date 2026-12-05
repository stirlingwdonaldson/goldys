package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.*;

import com.goldys.platform.auth.*;
import com.goldys.platform.ingestion.ScheduledAdmissionAccounting.Schedule;
import com.goldys.platform.reconciliation.*;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest(
    properties = {
      "app.projection.dated-retry-initial-delay=3600000",
      "app.projection.receipt-retry-initial-delay=3600000"
    })
@Import(PostgresContainerConfiguration.class)
class ProcessingAttemptEvidenceIntegrationTest {
  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  @Autowired ProcessingAttemptEvidenceService evidence;
  @Autowired JdbcTemplate jdbc;
  @Autowired DatedProjectionQueue queue;
  @Autowired DatedProjectionWorker worker;
  @Autowired PlatformTransactionManager transactions;

  @Test
  void controlledSlotsSeparateDisabledOverlapMissingAndAdmittedWithoutInventingHistory() {
    Instant from = Instant.parse("2026-11-01T00:00:00Z");
    Instant cutoff = Instant.parse("2026-11-01T01:00:00Z");
    UUID disabled = definition(Schedule.CTB_SFTP, from, false);
    UUID enabled = definition(Schedule.CTB_SFTP, from.plusSeconds(900), true);
    UUID run = UUID.randomUUID();
    jdbc.update(
        "INSERT INTO ingestion_run(id,source_system,connector_name,status,started_at) VALUES(?, 'CTB','accounting-test','SUCCESS',?)",
        run,
        Timestamp.from(from));
    admission(enabled, from.plusSeconds(900), "OVERLAP", run);
    admission(enabled, from.plusSeconds(2700), "ADMITTED", run);
    var result = evidence.slots(OWNER, Schedule.CTB_SFTP, from, cutoff, 0);
    assertThat(result.items()).hasSize(4);
    assertThat(result.items())
        .extracting(row -> row.get("state"))
        .containsExactly(
            "DISABLED",
            "OBSERVED_CALLBACK_ASSOCIATION",
            "NO_OBSERVED_ADMISSION",
            "OBSERVED_CALLBACK_ASSOCIATION");
    assertThat(result.items().get(1).get("observations").toString()).contains("OVERLAP");
    assertThat(result.hasMore()).isFalse();
    assertThat(result.qualification())
        .contains("LAST_OBSERVED_CONFIGURATION", "inferred", "not proof");
    assertThat(result.firstConfigurationObservation()).isEqualTo(from);
    assertThatThrownBy(
            () ->
                jdbc.update(
                    "UPDATE scheduled_definition_observation SET enabled=true WHERE id=?",
                    disabled))
        .hasMessageContaining("append-only");
    assertThatThrownBy(() -> jdbc.execute("TRUNCATE projection_attempt_outcome"))
        .hasMessageContaining("append-only");
  }

  @Test
  void boundedPaginationDoesNotHideRemainingDerivedSlots() {
    Instant from = Instant.parse("2026-11-03T00:00:00Z");
    definition(Schedule.TANDA_PULL, from, false);
    Instant cutoff = from.plusSeconds(30 * 3600);
    var first = evidence.slots(OWNER, Schedule.TANDA_PULL, from, cutoff, 0);
    var second = evidence.slots(OWNER, Schedule.TANDA_PULL, from, cutoff, 1);
    assertThat(first.items()).hasSize(100);
    assertThat(first.hasMore()).isTrue();
    assertThat(second.items()).hasSize(20);
    assertThat(second.hasMore()).isFalse();
    assertThat(first.items()).doesNotContainAnyElementsOf(second.items());
  }

  @Test
  void publicationFailureThenSuccessRetainsHistoryAndReadinessStillUsesGeneration() {
    var date = LocalDate.of(2031, 2, 17);
    var kind = DatedProjectionQueue.Kind.PAYMENTS;
    new TransactionTemplate(transactions).executeWithoutResult(status -> queue.request(kind, date));
    Instant from = Instant.now().minusSeconds(1);
    worker.flush(
        kind,
        d -> {
          throw new IllegalStateException("private payload secret");
        });
    assertThat(queue.health(kind, date, date).pending()).isEqualTo(1);
    worker.flush(kind, d -> {});
    assertThat(queue.health(kind, date, date).pending()).isZero();
    var result = evidence.projections(OWNER, from, Instant.now(), 0);
    var selected =
        result.items().stream()
            .filter(
                row ->
                    row.get("trading_date") instanceof java.sql.Date observedDate
                        && date.equals(observedDate.toLocalDate()))
            .toList();
    assertThat(selected)
        .extracting(row -> row.get("outcome"))
        .containsExactly("FAILED", "ACKNOWLEDGED");
    assertThat(selected).extracting(row -> row.get("repeated_target")).containsExactly(false, true);
    assertThat(selected.toString()).doesNotContain("private payload secret");
    assertThat(selected.getFirst()).containsKey("git_dirty").containsKey("configuration_sha256");
    assertThat(selected.getFirst().get("configuration_sha256").toString()).hasSize(64);
  }

  @Test
  void permissionIsCheckedBeforeEvidenceAndOversizedWindowsFailExplicitly() {
    var staff = new UserRole(new DepartmentCode("FOH"), new SeniorityCode("STAFF"));
    var cutoff = Instant.now();
    assertThatThrownBy(() -> evidence.projections(staff, cutoff.minusSeconds(60), cutoff, 0))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(
            () -> evidence.projections(OWNER, cutoff.minusSeconds(32 * 86400), cutoff, 0))
        .isInstanceOf(IllegalArgumentException.class);
  }

  private UUID definition(Schedule schedule, Instant at, boolean enabled) {
    UUID runtime = UUID.randomUUID();
    UUID id = UUID.randomUUID();
    jdbc.update(
        "INSERT INTO processing_runtime_observation(id,observed_at,configuration_sha256) VALUES(?,?,?)",
        runtime,
        Timestamp.from(at),
        "0".repeat(64));
    jdbc.update(
        "INSERT INTO scheduled_definition_observation(id,runtime_id,schedule,observed_at,enabled,cron,zone) VALUES(?,?,?,?,?,'0 */15 * * * *','UTC')",
        id,
        runtime,
        schedule.name(),
        Timestamp.from(at),
        enabled);
    return id;
  }

  private void admission(UUID definition, Instant due, String decision, UUID run) {
    jdbc.update(
        "INSERT INTO scheduled_admission_event(id,definition_id,observed_at,due_at,trigger_kind,decision,run_id) VALUES(?,?,?,?,'CRON',?,?)",
        UUID.randomUUID(),
        definition,
        Timestamp.from(due.plusSeconds(1)),
        Timestamp.from(due),
        decision,
        run);
  }
}
