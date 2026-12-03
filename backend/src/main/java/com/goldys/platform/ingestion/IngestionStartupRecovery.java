package com.goldys.platform.ingestion;

import java.time.Clock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationStartedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Component
class IngestionStartupRecovery {
  private static final Logger log = LoggerFactory.getLogger(IngestionStartupRecovery.class);
  private static final Clock CLOCK = Clock.systemUTC();

  private final IngestionRunService runs;

  IngestionStartupRecovery(IngestionRunService runs) {
    this.runs = runs;
  }

  @EventListener(ApplicationStartedEvent.class)
  void recover() {
    int recovered = runs.recoverDanglingRuns(CLOCK.instant());
    if (recovered > 0) {
      log.warn(
          "Recovered {} dangling ingestion run(s) left RUNNING by a previous shutdown", recovered);
    }
  }
}
