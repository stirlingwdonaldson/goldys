package com.goldys.platform.ingestion;

import com.goldys.platform.config.ProcessingRuntime;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.ZoneId;
import java.util.UUID;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ScheduledAdmissionAccounting {
  public enum Schedule {
    CTB_PULL,
    CTB_STOCKTAKES,
    TANDA_PULL,
    CTB_SFTP
  }

  public enum Trigger {
    CRON,
    STARTUP,
    MANUAL,
    RETRY
  }

  private final JdbcTemplate jdbc;
  private final ProcessingRuntime runtime;
  private final Environment environment;

  public ScheduledAdmissionAccounting(
      JdbcTemplate jdbc, ProcessingRuntime runtime, Environment environment) {
    this.jdbc = jdbc;
    this.runtime = runtime;
    this.environment = environment;
  }

  @EventListener(ApplicationReadyEvent.class)
  @Transactional
  public void observeConfiguration() {
    for (var schedule : Schedule.values()) definition(schedule);
  }

  private UUID definition(Schedule schedule) {
    UUID runtimeId = runtime.retain();
    String zone =
        ZoneId.of(environment.getProperty("app.venue.timezone", "Australia/Melbourne")).getId();
    String enabledKey;
    String cronKey;
    String defaultCron;
    boolean defaultEnabled;
    switch (schedule) {
      case CTB_PULL -> {
        enabledKey = "app.scheduling.ctb.enabled";
        cronKey = "app.scheduling.ctb.cron";
        defaultCron = "0 0 4 * * *";
        defaultEnabled = true;
      }
      case CTB_STOCKTAKES -> {
        enabledKey = "app.scheduling.ctb.enabled";
        cronKey = "app.scheduling.ctb.stocktakes-cron";
        defaultCron = "0 0 18 * * *";
        defaultEnabled = true;
      }
      case TANDA_PULL -> {
        enabledKey = "tanda.sync-enabled";
        cronKey = "tanda.sync-cron";
        defaultCron = "0 15 * * * *";
        defaultEnabled = false;
      }
      case CTB_SFTP -> {
        enabledKey = "ctb.sftp.enabled";
        cronKey = "ctb.sftp.cron";
        defaultCron = "0 */15 * * * *";
        defaultEnabled = false;
      }
      default -> throw new IllegalArgumentException("Unsupported schedule");
    }
    String cron = environment.getProperty(cronKey, defaultCron);
    boolean enabled = environment.getProperty(enabledKey, Boolean.class, defaultEnabled);
    if (!cron.equals("-")) CronExpression.parse(cron);
    if (cron.length() > 100) throw new IllegalArgumentException("Schedule expression too long");
    jdbc.update(
        """
        INSERT INTO scheduled_definition_observation(id,runtime_id,schedule,observed_at,enabled,cron,zone)
        VALUES(?,?,?,clock_timestamp(),?,?,?) ON CONFLICT(runtime_id,schedule) DO NOTHING
        """,
        UUID.randomUUID(),
        runtimeId,
        schedule.name(),
        enabled && !cron.equals("-"),
        cron,
        zone);
    return jdbc.queryForObject(
        "SELECT id FROM scheduled_definition_observation WHERE runtime_id=? AND schedule=?",
        UUID.class,
        runtimeId,
        schedule.name());
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void admitted(Schedule schedule, Trigger trigger, UUID runId, boolean overlap) {
    UUID definitionId = definition(schedule);
    Instant observed = Instant.now();
    var details =
        jdbc.queryForMap(
            "SELECT cron,zone FROM scheduled_definition_observation WHERE id=?", definitionId);
    Instant due = null;
    if (trigger == Trigger.CRON && !details.get("cron").equals("-")) {
      var next =
          CronExpression.parse((String) details.get("cron"))
              .next(observed.minusSeconds(60).atZone(ZoneId.of((String) details.get("zone"))));
      if (next != null && !next.toInstant().isAfter(observed)) due = next.toInstant();
    }
    jdbc.update(
        """
        INSERT INTO scheduled_admission_event(id,definition_id,observed_at,due_at,trigger_kind,decision,run_id)
        VALUES(?,?,?,?,?,?,?)
        """,
        UUID.randomUUID(),
        definitionId,
        Timestamp.from(observed),
        due == null ? null : Timestamp.from(due),
        trigger.name(),
        overlap ? "OVERLAP" : "ADMITTED",
        runId);
  }
}
