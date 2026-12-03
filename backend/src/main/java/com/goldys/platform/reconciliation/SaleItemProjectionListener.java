package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.SaleItemRecorded;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class SaleItemProjectionListener {
  private final SaleItemProjector projector;
  private final DatedProjectionQueue queue;
  private final DatedProjectionWorker worker;

  public SaleItemProjectionListener(
      SaleItemProjector projector, DatedProjectionQueue queue, DatedProjectionWorker worker) {
    this.projector = projector;
    this.queue = queue;
    this.worker = worker;
  }

  @EventListener
  public void on(SaleItemRecorded event) {
    queue.request(DatedProjectionQueue.Kind.SALE_ITEMS, event.tradingDate());
  }

  public ProjectionQueueSnapshot projectionQueue() {
    return worker.snapshot(DatedProjectionQueue.Kind.SALE_ITEMS);
  }

  @Scheduled(
      fixedDelay = 2000,
      initialDelayString = "${app.projection.dated-retry-initial-delay:0}")
  public void flushPendingDates() {
    worker.flush(DatedProjectionQueue.Kind.SALE_ITEMS, projector::recompute);
  }
}
