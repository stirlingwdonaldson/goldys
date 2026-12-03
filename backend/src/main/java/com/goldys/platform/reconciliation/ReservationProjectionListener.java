package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.ReservationRecorded;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class ReservationProjectionListener {
  private final ReservationProjector projector;
  private final DatedProjectionQueue queue;
  private final DatedProjectionWorker worker;

  public ReservationProjectionListener(
      ReservationProjector projector, DatedProjectionQueue queue, DatedProjectionWorker worker) {
    this.projector = projector;
    this.queue = queue;
    this.worker = worker;
  }

  @EventListener
  public void on(ReservationRecorded event) {
    queue.request(DatedProjectionQueue.Kind.RESERVATIONS, event.tradingDate());
  }

  public ProjectionQueueSnapshot projectionQueue() {
    return worker.snapshot(DatedProjectionQueue.Kind.RESERVATIONS);
  }

  @Scheduled(
      fixedDelay = 2000,
      initialDelayString = "${app.projection.dated-retry-initial-delay:0}")
  public void flushPendingDates() {
    worker.flush(DatedProjectionQueue.Kind.RESERVATIONS, projector::recompute);
  }
}
