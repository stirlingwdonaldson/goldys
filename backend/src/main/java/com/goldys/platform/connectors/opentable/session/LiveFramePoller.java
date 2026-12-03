package com.goldys.platform.connectors.opentable.session;

import java.time.Duration;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

final class LiveFramePoller implements AutoCloseable {
  private static final Logger log = LoggerFactory.getLogger(LiveFramePoller.class);

  private final ScheduledExecutorService scheduler;
  private final Duration interval;
  private final Supplier<ScreencastFrame> capture;
  private final Consumer<ScreencastFrame> onFrame;

  private ScheduledFuture<?> task;

  LiveFramePoller(
      ScheduledExecutorService scheduler,
      Duration interval,
      Supplier<ScreencastFrame> capture,
      Consumer<ScreencastFrame> onFrame) {
    this.scheduler = scheduler;
    this.interval = interval;
    this.capture = capture;
    this.onFrame = onFrame;
  }

  void start() {
    long millis = Math.max(1, interval.toMillis());
    task = scheduler.scheduleWithFixedDelay(this::tick, 0, millis, TimeUnit.MILLISECONDS);
  }

  private void tick() {
    try {
      ScreencastFrame frame = capture.get();
      if (frame != null) {
        onFrame.accept(frame);
      }
    } catch (RuntimeException e) {
      log.debug("Live view frame capture failed: {}", e.getMessage());
    }
  }

  @Override
  public void close() {
    if (task != null) {
      task.cancel(false);
      task = null;
    }
  }
}
