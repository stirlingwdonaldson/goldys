package com.goldys.platform.ingestion;

import com.goldys.platform.ingestion.port.SourceConnector;
import java.sql.Timestamp;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(
    name = "app.scheduling.ctb.enabled",
    havingValue = "true",
    matchIfMissing = true)
class CtbStocktakePull {
  private static final Logger log = LoggerFactory.getLogger(CtbStocktakePull.class);

  static final String FULL_PULL_RUNNING =
      """
      SELECT EXISTS(SELECT 1 FROM ingestion_run
        WHERE source_system='CTB' AND connector_name='ctb-revenue'
          AND status='RUNNING' AND started_at >= ?)
      """;

  private final IngestionService ingestion;
  private final SourceConnector connector;
  private final JdbcTemplate jdbc;

  CtbStocktakePull(
      IngestionService ingestion,
      @Qualifier("ctbStocktakeConnector") SourceConnector connector,
      JdbcTemplate jdbc) {
    this.ingestion = ingestion;
    this.connector = connector;
    this.jdbc = jdbc;
  }

  @Scheduled(
      cron = "${app.scheduling.ctb.stocktakes-cron:0 0 18 * * *}",
      zone = "${app.venue.timezone:Australia/Melbourne}")
  void pullStocktakes() {
    try {
      if (fullPullRunning()) {
        log.info("Skipped the CTB stocktake pull; a full CTB pull is already reading stocktakes");
        return;
      }
      ingestion.runScheduledConnector(
          connector,
          ScheduledAdmissionAccounting.Schedule.CTB_STOCKTAKES,
          ScheduledAdmissionAccounting.Trigger.CRON);
    } catch (RuntimeException e) {
      log.warn("Scheduled CTB stocktake pull failed", e);
    }
  }

  private boolean fullPullRunning() {
    return Boolean.TRUE.equals(
        jdbc.queryForObject(
            FULL_PULL_RUNNING,
            Boolean.class,
            Timestamp.from(Instant.now().minus(IngestionService.MAX_RUN_DURATION))));
  }
}
