package com.goldys.platform.application;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Keeps the default report screens warm so first loads are served from Redis. Each refresh
 * overwrites the entry, which bounds staleness by the refresh interval rather than the TTL.
 */
@Component
@ConditionalOnProperty(name = "app.report-cache.enabled", havingValue = "true")
class ReportCacheWarmer {
  private static final Logger log = LoggerFactory.getLogger(ReportCacheWarmer.class);
  private final ReportCache cache;
  private final WeeklyReportService weekly;
  private final ActualObservationReportService observations;

  ReportCacheWarmer(
      ReportCache cache, WeeklyReportService weekly, ActualObservationReportService observations) {
    this.cache = cache;
    this.weekly = weekly;
    this.observations = observations;
  }

  // A deploy may change the report shape; never read entries written by a previous build.
  @PostConstruct
  void dropPreviousBuildEntries() {
    cache.clear(ReportCache.WEEKLY);
    cache.clear(ReportCache.ACTUAL_OBSERVATIONS);
  }

  @Scheduled(
      initialDelayString = "PT20S",
      fixedDelayString = "${app.report-cache.refresh-interval:PT5M}")
  void refresh() {
    try {
      weekly.refreshDefaultCache();
    } catch (RuntimeException e) {
      log.warn("Weekly report cache refresh failed", e);
    }
    try {
      observations.refreshDefaultCache();
    } catch (RuntimeException e) {
      log.warn("Actual-observation report cache refresh failed", e);
    }
  }
}
