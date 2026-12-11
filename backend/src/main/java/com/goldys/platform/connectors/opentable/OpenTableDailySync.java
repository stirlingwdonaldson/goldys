package com.goldys.platform.connectors.opentable;

import com.goldys.platform.connectors.opentable.session.OpenTableSessionService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "opentable.api-enabled", havingValue = "true")
class OpenTableDailySync {
  private static final Logger log = LoggerFactory.getLogger(OpenTableDailySync.class);

  private final OpenTableSessionService session;

  OpenTableDailySync(OpenTableSessionService session) {
    this.session = session;
  }

  @Scheduled(
      cron = "${opentable.daily-sync.cron:0 30 5 * * *}",
      zone = "${app.venue.timezone:Australia/Melbourne}")
  void sync() {
    log.info("OpenTable daily sync: {}", session.runScheduled());
  }
}
