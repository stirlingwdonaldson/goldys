package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.DailySalesRecorded;
import com.goldys.platform.canonical.SaleItemRecorded;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class DailySalesProjectionListener {
  private final DailySalesProjector projector;
  private final Set<LocalDate> saleItemDates = ConcurrentHashMap.newKeySet();

  public DailySalesProjectionListener(DailySalesProjector projector) {
    this.projector = projector;
  }

  @EventListener
  public void on(DailySalesRecorded event) {
    projector.recompute(event.tradingDate());
  }

  @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
  public void on(SaleItemRecorded event) {
    saleItemDates.add(event.tradingDate());
  }

  @Scheduled(
      fixedDelay = 5000,
      initialDelayString = "${app.projection.dated-retry-initial-delay:0}")
  public void flushSaleItemDates() {
    List<LocalDate> dates = List.copyOf(saleItemDates);
    if (dates.isEmpty()) {
      return;
    }
    dates.forEach(saleItemDates::remove);
    try {
      projector.recompute(dates.toArray(LocalDate[]::new));
    } catch (RuntimeException e) {
      saleItemDates.addAll(dates);
      throw e;
    }
  }
}
