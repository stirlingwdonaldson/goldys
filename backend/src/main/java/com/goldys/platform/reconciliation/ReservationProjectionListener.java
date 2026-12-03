package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.ReservationRecorded;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class ReservationProjectionListener {
  private final ReservationProjector projector;
  private final DebouncedProjectionFlusher flusher = new DebouncedProjectionFlusher();

  public ReservationProjectionListener(ReservationProjector projector) {
    this.projector = projector;
  }

  @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
  public void on(ReservationRecorded event) {
    flusher.enqueue(event.tradingDate());
  }

  public ProjectionQueueSnapshot projectionQueue() {
    return flusher.snapshot();
  }

  @Scheduled(fixedDelay = 2000)
  public void flushPendingDates() {
    flusher.flush(projector::recompute);
  }
}
