package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.ReceiptEvidenceRecorded;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class ReceiptEvidenceProjectionListener {
  private static final Logger log =
      LoggerFactory.getLogger(ReceiptEvidenceProjectionListener.class);
  private final ReceiptEvidenceProjectionQueue queue;

  public ReceiptEvidenceProjectionListener(ReceiptEvidenceProjectionQueue queue) {
    this.queue = queue;
  }

  @EventListener
  public void on(ReceiptEvidenceRecorded event) {
    queue.request();
  }

  @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
  public void afterCommit(ReceiptEvidenceRecorded event) {
    flushPending();
  }

  @Scheduled(
      fixedDelay = 2000,
      initialDelayString = "${app.projection.receipt-retry-initial-delay:2000}")
  public void flushPending() {
    try {
      queue.flush();
    } catch (RuntimeException failure) {
      log.warn(
          "Receipt evidence projection retry unavailable ({})", failure.getClass().getSimpleName());
    }
  }
}
