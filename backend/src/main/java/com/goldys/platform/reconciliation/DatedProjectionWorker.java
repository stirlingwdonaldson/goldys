package com.goldys.platform.reconciliation;

import java.time.LocalDate;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Consumer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class DatedProjectionWorker {
  private static final Logger log = LoggerFactory.getLogger(DatedProjectionWorker.class);
  private static final int BATCH_SIZE = 25;
  private final DatedProjectionQueue queue;
  private final DatedProjectionPublisher publisher;
  private final Map<DatedProjectionQueue.Kind, AtomicInteger> active = new ConcurrentHashMap<>();

  public DatedProjectionWorker(DatedProjectionQueue queue, DatedProjectionPublisher publisher) {
    this.queue = queue;
    this.publisher = publisher;
  }

  public void flush(DatedProjectionQueue.Kind kind, Consumer<LocalDate> recompute) {
    for (var work : queue.pending(kind, BATCH_SIZE)) {
      var count = active.computeIfAbsent(kind, k -> new AtomicInteger());
      count.incrementAndGet();
      try {
        publisher.publish(work, recompute);
      } catch (RuntimeException failure) {
        try {
          queue.failed(work);
        } catch (RuntimeException unavailable) {
          log.warn(
              "Projection failure recording unavailable; durable work remains pending kind={} date={}",
              kind,
              work.date());
        }
        log.warn(
            "Projection remains pending kind={} date={} generation={}",
            kind,
            work.date(),
            work.generation());
      } finally {
        count.decrementAndGet();
      }
    }
  }

  public ProjectionQueueSnapshot snapshot(DatedProjectionQueue.Kind kind) {
    var health = queue.health(kind, null, null);
    return new ProjectionQueueSnapshot(
        Math.toIntExact(health.pending()),
        active.getOrDefault(kind, new AtomicInteger()).get(),
        Math.toIntExact(health.failed()));
  }
}
