package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.ingestion.ScheduledAdmissionAccounting.Schedule;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProcessingAttemptEvidenceService {
  private static final ResourceKey RESOURCE = new ResourceKey("processing.attempt-evidence");
  private static final int PAGE_SIZE = 100;
  private final PermissionService permissions;
  private final JdbcTemplate jdbc;

  public record Page(
      Instant from,
      Instant cutoff,
      int page,
      List<Map<String, Object>> items,
      boolean hasMore,
      String qualification,
      Instant firstConfigurationObservation) {}

  public ProcessingAttemptEvidenceService(PermissionService permissions, JdbcTemplate jdbc) {
    this.permissions = permissions;
    this.jdbc = jdbc;
  }

  private void validate(UserRole role, Instant from, Instant cutoff, int page) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    if (from == null
        || cutoff == null
        || !from.isBefore(cutoff)
        || cutoff.isAfter(Instant.now())
        || Duration.between(from, cutoff).compareTo(Duration.ofDays(31)) > 0
        || page < 0
        || page > 10000)
      throw new IllegalArgumentException(
          "Require a past window of at most 31 days and page 0–10000");
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Page projections(UserRole role, Instant from, Instant cutoff, int page) {
    validate(role, from, cutoff, page);
    var rows =
        jdbc.queryForList(
            """
        SELECT a.id,a.projection_kind,a.trading_date,a.target_generation,a.started_at,
          coalesce(o.outcome,'OUTCOME_UNKNOWN') AS outcome,o.recorded_at,o.failure_type,
          r.id AS runtime_id,r.git_revision,r.build_version,r.git_dirty,r.configuration_sha256,
          EXISTS(SELECT 1 FROM projection_attempt previous
            WHERE previous.projection_kind=a.projection_kind
            AND previous.trading_date IS NOT DISTINCT FROM a.trading_date
            AND previous.target_generation=a.target_generation
            AND (previous.started_at,previous.id)<(a.started_at,a.id)) AS repeated_target
        FROM projection_attempt a JOIN processing_runtime_observation r ON r.id=a.runtime_id
        LEFT JOIN projection_attempt_outcome o ON o.attempt_id=a.id AND o.recorded_at<?
        WHERE a.started_at>=? AND a.started_at<? ORDER BY a.started_at,a.id LIMIT ? OFFSET ?
        """,
            Timestamp.from(cutoff),
            Timestamp.from(from),
            Timestamp.from(cutoff),
            PAGE_SIZE + 1,
            page * PAGE_SIZE);
    return paged(
        from,
        cutoff,
        page,
        rows,
        "Durable dated and receipt queues only; repeated_target means a prior selected target, not proof of prior publication. Missing terminal evidence is OUTCOME_UNKNOWN. Retained indefinitely; no pre-instrumentation reconstruction.",
        null);
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Page admissions(UserRole role, Instant from, Instant cutoff, int page) {
    validate(role, from, cutoff, page);
    var rows =
        jdbc.queryForList(
            """
        SELECT e.id,d.schedule,e.observed_at,e.due_at,e.trigger_kind,e.decision,e.run_id,
          run.status AS run_status_observed_now,d.enabled,d.cron,d.zone,r.git_revision,r.build_version,r.git_dirty,r.configuration_sha256,r.id AS runtime_id
        FROM scheduled_admission_event e JOIN scheduled_definition_observation d ON d.id=e.definition_id
        JOIN processing_runtime_observation r ON r.id=d.runtime_id JOIN ingestion_run run ON run.id=e.run_id
        WHERE e.observed_at>=? AND e.observed_at<? ORDER BY e.observed_at,e.id LIMIT ? OFFSET ?
        """,
            Timestamp.from(from),
            Timestamp.from(cutoff),
            PAGE_SIZE + 1,
            page * PAGE_SIZE);
    return paged(
        from,
        cutoff,
        page,
        rows,
        "Admission events are not separate ingestion attempts. Run status is observed now, not reconstructed at cutoff. Due association uses callback clock within 60 seconds; a null due does not establish a missed slot.",
        null);
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Page slots(UserRole role, Schedule schedule, Instant from, Instant cutoff, int page) {
    validate(role, from, cutoff, page);
    if (schedule == null) throw new IllegalArgumentException("Schedule is required");
    var first =
        jdbc.queryForObject(
            "SELECT min(observed_at) FROM scheduled_definition_observation WHERE schedule=?",
            Timestamp.class,
            schedule.name());
    var definitions =
        jdbc.queryForList(
            """
        SELECT d.*,r.git_revision,r.build_version,r.git_dirty,r.configuration_sha256,
          lead(d.observed_at) OVER(ORDER BY d.observed_at,d.id) AS next_observation
        FROM scheduled_definition_observation d JOIN processing_runtime_observation r ON r.id=d.runtime_id
        WHERE d.schedule=? AND d.observed_at<? ORDER BY d.observed_at,d.id
        """,
            schedule.name(),
            Timestamp.from(cutoff));
    List<Map<String, Object>> slots = new ArrayList<>();
    long skipped = 0;
    for (var definition : definitions) {
      Instant start = ((Timestamp) definition.get("observed_at")).toInstant();
      Instant end =
          definition.get("next_observation") == null
              ? cutoff
              : ((Timestamp) definition.get("next_observation")).toInstant();
      if (!end.isAfter(from) || definition.get("cron").equals("-")) continue;
      if (start.isBefore(from)) start = from;
      var cron = CronExpression.parse((String) definition.get("cron"));
      var due = cron.next(start.minusNanos(1).atZone(ZoneId.of((String) definition.get("zone"))));
      while (due != null && due.toInstant().isBefore(end)) {
        if (++skipped > 1_000_101)
          throw new IllegalArgumentException("Schedule window too dense; choose a shorter window");
        if (skipped > page * PAGE_SIZE) {
          Instant instant = due.toInstant();
          var observations =
              jdbc.queryForList(
                  """
              SELECT e.id,e.decision,e.run_id FROM scheduled_admission_event e
              WHERE e.definition_id=? AND e.due_at=? AND e.observed_at<? ORDER BY e.observed_at,e.id
              """,
                  definition.get("id"),
                  Timestamp.from(instant),
                  Timestamp.from(cutoff));
          var row = new java.util.LinkedHashMap<String, Object>();
          row.put("schedule", schedule);
          row.put("dueAt", instant);
          row.put("definitionId", definition.get("id"));
          row.put("runtimeId", definition.get("runtime_id"));
          row.put("gitRevision", definition.get("git_revision"));
          row.put("buildVersion", definition.get("build_version"));
          row.put("gitDirty", definition.get("git_dirty"));
          row.put("configurationSha256", definition.get("configuration_sha256"));
          row.put("cron", definition.get("cron"));
          row.put("zone", definition.get("zone"));
          row.put(
              "state",
              !((Boolean) definition.get("enabled"))
                  ? "DISABLED"
                  : observations.isEmpty()
                      ? "NO_OBSERVED_ADMISSION"
                      : "OBSERVED_CALLBACK_ASSOCIATION");
          row.put("observations", observations);
          slots.add(row);
          if (slots.size() > PAGE_SIZE)
            return paged(
                from,
                cutoff,
                page,
                slots,
                slotQualification(),
                first == null ? null : first.toInstant());
        }
        due = cron.next(due);
      }
    }
    return paged(
        from, cutoff, page, slots, slotQualification(), first == null ? null : first.toInstant());
  }

  private static String slotQualification() {
    return "LAST_OBSERVED_CONFIGURATION: derived slots use configuration observed at application startup, including disabled schedules. Pre-observation history and changes during downtime are unknown. Callback-clock association is inferred within 60 seconds; NO_OBSERVED_ADMISSION means no matching evidence by cutoff, not proof of failed startup or host availability. Retained indefinitely.";
  }

  private static Page paged(
      Instant from,
      Instant cutoff,
      int page,
      List<Map<String, Object>> rows,
      String qualification,
      Instant first) {
    return new Page(
        from,
        cutoff,
        page,
        List.copyOf(rows.subList(0, Math.min(rows.size(), PAGE_SIZE))),
        rows.size() > PAGE_SIZE,
        qualification,
        first);
  }
}
