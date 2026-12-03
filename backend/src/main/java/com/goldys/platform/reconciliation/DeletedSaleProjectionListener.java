package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.DeletedSaleRecorded;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class DeletedSaleProjectionListener {
  private final DeletedSaleProjector projector;
  private final DatedProjectionQueue queue;
  private final DatedProjectionWorker worker;

  public DeletedSaleProjectionListener(
      DeletedSaleProjector projector, DatedProjectionQueue queue, DatedProjectionWorker worker) {
    this.projector = projector;
    this.queue = queue;
    this.worker = worker;
  }

  @EventListener
  public void on(DeletedSaleRecorded event) {
    queue.request(DatedProjectionQueue.Kind.DELETED_SALES, event.tradingDate());
  }

  public ProjectionQueueSnapshot projectionQueue() {
    return worker.snapshot(DatedProjectionQueue.Kind.DELETED_SALES);
  }

  @Scheduled(
      fixedDelay = 2000,
      initialDelayString = "${app.projection.dated-retry-initial-delay:0}")
  public void flushPendingDates() {
    worker.flush(DatedProjectionQueue.Kind.DELETED_SALES, projector::recompute);
  }
}
