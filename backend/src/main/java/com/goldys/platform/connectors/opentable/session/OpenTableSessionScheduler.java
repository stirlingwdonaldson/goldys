package com.goldys.platform.connectors.opentable.session;

import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;

public final class OpenTableSessionScheduler implements AutoCloseable {

  private final ScheduledExecutorService delegate;

  public OpenTableSessionScheduler() {
    this.delegate =
        Executors.newSingleThreadScheduledExecutor(
            runnable -> {
              Thread thread = new Thread(runnable, "opentable-session");
              thread.setDaemon(true);
              return thread;
            });
  }

  public ScheduledExecutorService delegate() {
    return delegate;
  }

  @Override
  public void close() {
    delegate.shutdownNow();
  }
}
