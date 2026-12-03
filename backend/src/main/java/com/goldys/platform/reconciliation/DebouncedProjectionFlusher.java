package com.goldys.platform.reconciliation;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.function.Consumer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

final class DebouncedProjectionFlusher {
  private static final Logger log = LoggerFactory.getLogger(DebouncedProjectionFlusher.class);

  private final Set<LocalDate> pendingDates = new HashSet<>();
  private final Set<LocalDate> inFlight = new HashSet<>();
  private final Set<LocalDate> failedDates = new HashSet<>();

  synchronized void enqueue(LocalDate date) {
    pendingDates.add(date);
  }

  synchronized ProjectionQueueSnapshot snapshot() {
    return new ProjectionQueueSnapshot(pendingDates.size(), inFlight.size(), failedDates.size());
  }

  void flush(Consumer<LocalDate> recompute) {
    List<LocalDate> dates;
    synchronized (this) {
      dates = new ArrayList<>(pendingDates);
    }
    for (LocalDate date : dates) {
      synchronized (this) {
        if (inFlight.contains(date) || !pendingDates.remove(date)) continue;
        inFlight.add(date);
      }
      try {
        recompute.accept(date);
        synchronized (this) {
          failedDates.remove(date);
        }
      } catch (RuntimeException e) {
        synchronized (this) {
          pendingDates.add(date);
          failedDates.add(date);
        }
        log.error("Projection recompute failed for {}; re-queued for retry", date, e);
      } finally {
        synchronized (this) {
          inFlight.remove(date);
        }
      }
    }
  }
}
