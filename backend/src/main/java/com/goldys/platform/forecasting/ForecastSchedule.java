package com.goldys.platform.forecasting;

import com.goldys.platform.semantic.catalog.MetricId;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "forecasting.timesfm.enabled", havingValue = "true")
class ForecastSchedule {
  static final String CREATED_BY = "daily schedule";
  static final int HISTORY_DAYS = 365;
  static final int HORIZON_DAYS = 90;
  private static final Logger log = LoggerFactory.getLogger(ForecastSchedule.class);

  private final ForecastService forecasts;
  private final ForecastRunRepository runs;
  private final Clock clock;

  ForecastSchedule(
      ForecastService forecasts,
      ForecastRunRepository runs,
      @Qualifier("venueCalendarClock") Clock clock) {
    this.forecasts = forecasts;
    this.runs = runs;
    this.clock = clock;
  }

  @EventListener(ApplicationReadyEvent.class)
  @Scheduled(
      cron = "${forecasting.daily-run.cron:0 0 7,10,13 * * *}",
      zone = "${app.venue.timezone:Australia/Melbourne}")
  void refresh() {
    String target = MetricId.SALES_NET.value();
    LocalDate yesterday = LocalDate.now(clock).minusDays(1);
    try {
      if (hasCurrentRun(target, yesterday)) return;
      ForecastRun run =
          forecasts.submit(
              target, List.of(), yesterday.minusDays(HISTORY_DAYS), HORIZON_DAYS, CREATED_BY);
      log.info("Daily forecast {} started from sales to {}", run.id(), yesterday);
    } catch (RuntimeException e) {
      log.warn("Daily forecast could not start", e);
    }
  }

  private boolean hasCurrentRun(String target, LocalDate yesterday) {
    return runs
        .findByTargetMetricAndHistoryToAndStatusIn(
            target,
            yesterday,
            Set.of(
                ForecastRunStatus.QUEUED, ForecastRunStatus.RUNNING, ForecastRunStatus.SUCCEEDED))
        .stream()
        .anyMatch(run -> includesSalesOn(run.inputSnapshot(), yesterday));
  }

  private static boolean includesSalesOn(ForecastInputSnapshot snapshot, LocalDate date) {
    if (snapshot == null) return false;
    int at = snapshot.request().dates().indexOf(date);
    return at >= 0 && snapshot.request().net().get(at) != null;
  }
}
