package com.goldys.platform.ingestion;

import io.sentry.CheckIn;
import io.sentry.CheckInStatus;
import io.sentry.MonitorConfig;
import io.sentry.MonitorSchedule;
import io.sentry.Sentry;
import io.sentry.protocol.SentryId;
import java.util.Arrays;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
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

  private final IngestionService ingestion;
  private final MonitorConfig monitorConfig;

  @Value("${ctb.recipes.enabled:false}")
  private boolean recipeRefreshEnabled;

  CtbScheduledPull(
      IngestionService ingestion,
      @Value("${app.scheduling.ctb.cron:0 0 4 * * *}") String springCron,
      @Value("${app.venue.timezone:Australia/Melbourne}") String venueZone) {
    this.ingestion = ingestion;
    this.monitorConfig = monitorConfig(springCron, venueZone);
  }

  @Scheduled(
      cron = "${app.scheduling.ctb.cron:0 0 4 * * *}",
      zone = "${app.venue.timezone:Australia/Melbourne}")
  void pullCtb() {
    monitorConfig.setMaxRuntime(recipeRefreshEnabled ? 120L : 30L);
    SentryId checkInId = checkIn(null, CheckInStatus.IN_PROGRESS);
    try {
      ingestion.runScheduledConnector(
          "CTB",
          ScheduledAdmissionAccounting.Schedule.CTB_PULL,
          ScheduledAdmissionAccounting.Trigger.CRON,
          status -> checkIn(checkInId, isFailure(status) ? CheckInStatus.ERROR : CheckInStatus.OK));
    } catch (RuntimeException e) {
      checkIn(checkInId, CheckInStatus.ERROR);
      log.warn("Scheduled CTB pull failed", e);
    }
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
