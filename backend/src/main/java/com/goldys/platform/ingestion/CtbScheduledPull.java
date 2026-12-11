package com.goldys.platform.ingestion;

import io.sentry.CheckIn;
import io.sentry.CheckInStatus;
import io.sentry.MonitorConfig;
import io.sentry.MonitorSchedule;
import io.sentry.Sentry;
import io.sentry.protocol.SentryId;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(
    name = "app.scheduling.ctb.enabled",
    havingValue = "true",
    matchIfMissing = true)
class CtbScheduledPull {
  static final String MONITOR_SLUG = "ctb-scheduled-pull";
  private static final Logger log = LoggerFactory.getLogger(CtbScheduledPull.class);

  static final String ZERO_EVIDENCE_TRANSPORT_FAILURE =
      """
      SELECT coalesce((
        SELECT r.status='FAILED' AND r.persisted_count=0
          AND EXISTS(SELECT 1 FROM ingestion_failure f WHERE f.ingestion_run_id=r.id)
          AND NOT EXISTS(SELECT 1 FROM ingestion_failure f
            WHERE f.ingestion_run_id=r.id AND f.failure_type<>'CONNECTOR_FETCH_FAILED')
        FROM ingestion_run r WHERE r.source_system='CTB' AND r.connector_name='ctb-revenue'
        ORDER BY r.started_at DESC LIMIT 1), false)
      """;

  private final IngestionService ingestion;
  private final TaskScheduler scheduler;
  private final JdbcTemplate jdbc;
  private final MonitorConfig monitorConfig;
  private final ZoneId zone;
  private final Duration retryDelay;
  private LocalDate retriedOn;

  @Value("${ctb.recipes.enabled:false}")
  private boolean recipeRefreshEnabled;

  CtbScheduledPull(
      IngestionService ingestion,
      TaskScheduler scheduler,
      JdbcTemplate jdbc,
      @Value("${app.scheduling.ctb.cron:0 0 4 * * *}") String springCron,
      @Value("${app.venue.timezone:Australia/Melbourne}") String venueZone,
      @Value("${app.scheduling.ctb.outage-retry-delay:PT20M}") Duration retryDelay) {
    this.ingestion = ingestion;
    this.scheduler = scheduler;
    this.jdbc = jdbc;
    this.monitorConfig = monitorConfig(springCron, venueZone);
    this.zone = ZoneId.of(venueZone);
    this.retryDelay = retryDelay;
  }

  @Scheduled(
      cron = "${app.scheduling.ctb.cron:0 0 4 * * *}",
      zone = "${app.venue.timezone:Australia/Melbourne}")
  void pullCtb() {
    pull(ScheduledAdmissionAccounting.Trigger.CRON);
  }

  private void pull(ScheduledAdmissionAccounting.Trigger trigger) {
    monitorConfig.setMaxRuntime(recipeRefreshEnabled ? 120L : 30L);
    SentryId checkInId = checkIn(null, CheckInStatus.IN_PROGRESS);
    try {
      ingestion.runScheduledConnector(
          "CTB",
          ScheduledAdmissionAccounting.Schedule.CTB_PULL,
          trigger,
          status -> {
            checkIn(checkInId, isFailure(status) ? CheckInStatus.ERROR : CheckInStatus.OK);
            if (trigger == ScheduledAdmissionAccounting.Trigger.CRON
                && status == IngestionStatus.FAILED) retryAfterOutage();
          });
    } catch (RuntimeException e) {
      checkIn(checkInId, CheckInStatus.ERROR);
      log.warn("Scheduled CTB pull failed", e);
    }
  }

  private void retryAfterOutage() {
    if (!Boolean.TRUE.equals(jdbc.queryForObject(ZERO_EVIDENCE_TRANSPORT_FAILURE, Boolean.class)))
      return;
    LocalDate today = LocalDate.now(zone);
    synchronized (this) {
      if (today.equals(retriedOn)) return;
      retriedOn = today;
    }
    log.warn("Scheduled CTB pull reached no source evidence; retrying once in {}", retryDelay);
    scheduler.schedule(
        () -> pull(ScheduledAdmissionAccounting.Trigger.RETRY), Instant.now().plus(retryDelay));
  }

  static boolean isFailure(IngestionStatus status) {
    return status == IngestionStatus.FAILED || status == IngestionStatus.PARTIAL;
  }

  private SentryId checkIn(SentryId existing, CheckInStatus status) {
    try {
      CheckIn checkIn =
          existing == null
              ? new CheckIn(MONITOR_SLUG, status)
              : new CheckIn(existing, MONITOR_SLUG, status);
      checkIn.setMonitorConfig(monitorConfig);
      return Sentry.captureCheckIn(checkIn);
    } catch (RuntimeException e) {
      log.debug("Sentry check-in failed", e);
      return existing;
    }
  }

  static MonitorConfig monitorConfig(String springCron, String timezone) {
    String[] fields = springCron.trim().split("\\s+");
    String crontab =
        fields.length == 6 ? String.join(" ", Arrays.copyOfRange(fields, 1, 6)) : springCron;
    MonitorConfig config = new MonitorConfig(MonitorSchedule.crontab(crontab));
    config.setTimezone(timezone);
    config.setCheckinMargin(10L);
    config.setMaxRuntime(30L);
    return config;
  }
}
