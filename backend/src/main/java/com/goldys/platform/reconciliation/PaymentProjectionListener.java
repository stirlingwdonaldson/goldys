package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.PaymentRecorded;
import com.goldys.platform.canonical.PaymentRecoveryRecorded;
import java.time.LocalDate;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class PaymentProjectionListener {
  private final PaymentProjector projector;
  private final DatedProjectionQueue queue;
  private final DatedProjectionWorker worker;

  public PaymentProjectionListener(
      PaymentProjector projector, DatedProjectionQueue queue, DatedProjectionWorker worker) {
    this.projector = projector;
    this.queue = queue;
    this.worker = worker;
  }

  @EventListener
  public void on(PaymentRecorded event) {
    queue.request(DatedProjectionQueue.Kind.PAYMENTS, event.tradingDate());
  }

  @EventListener
  public void onRecovery(PaymentRecoveryRecorded event) {
    projector.recompute(event.tradingDates().toArray(LocalDate[]::new));
  }

  public ProjectionQueueSnapshot projectionQueue() {
    return worker.snapshot(DatedProjectionQueue.Kind.PAYMENTS);
  }

  @Scheduled(
      fixedDelay = 2000,
      initialDelayString = "${app.projection.dated-retry-initial-delay:0}")
  public void flushPendingDates() {
    worker.flush(DatedProjectionQueue.Kind.PAYMENTS, projector::recompute);
  }
}
