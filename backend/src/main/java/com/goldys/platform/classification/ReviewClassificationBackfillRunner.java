package com.goldys.platform.classification;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.task.TaskExecutor;
import org.springframework.stereotype.Component;

@Component
public class ReviewClassificationBackfillRunner implements ApplicationRunner {

  private final ReviewClassificationService service;
  private final TaskExecutor executor;

  public ReviewClassificationBackfillRunner(
      ReviewClassificationService service,
      @Qualifier("applicationTaskExecutor") TaskExecutor executor) {
    this.service = service;
    this.executor = executor;
  }

  @Override
  public void run(ApplicationArguments args) {
    executor.execute(service::backfill);
  }
}
