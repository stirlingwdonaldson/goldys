package com.goldys.platform.reconciliation;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.binder.MeterBinder;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;

@Component
public class ProjectionQueueMetrics implements MeterBinder {
  private final SaleItemProjectionListener sales;
  private final ReservationProjectionListener reservations;
  private final DeletedSaleProjectionListener deleted;
  private final PaymentProjectionListener payments;
  private final ReceiptEvidenceProjectionQueue receipts;

  public ProjectionQueueMetrics(
      SaleItemProjectionListener sales,
      ReservationProjectionListener reservations,
      DeletedSaleProjectionListener deleted,
      PaymentProjectionListener payments,
      ReceiptEvidenceProjectionQueue receipts) {
    this.sales = sales;
    this.reservations = reservations;
    this.deleted = deleted;
    this.payments = payments;
    this.receipts = receipts;
  }

  @Override
  public void bindTo(MeterRegistry registry) {
    bind(registry, "sale_items", sales::projectionQueue);
    bind(registry, "reservations", reservations::projectionQueue);
    bind(registry, "deleted_sales", deleted::projectionQueue);
    bind(registry, "payments", payments::projectionQueue);
    bindReceipt(registry, receipts::snapshot);
  }

  static void bindReceipt(
      MeterRegistry registry, Supplier<ReceiptEvidenceProjectionQueue.Snapshot> queue) {
    Gauge.builder("goldys.projection.pending", queue, q -> q.get().pending())
        .tag("domain", "receipt_evidence")
        .strongReference(true)
        .register(registry);
    Gauge.builder("goldys.projection.failed", queue, q -> q.get().failed())
        .tag("domain", "receipt_evidence")
        .strongReference(true)
        .register(registry);
  }

  static void bind(MeterRegistry registry, String domain, Supplier<ProjectionQueueSnapshot> queue) {
    Gauge.builder("goldys.projection.pending", queue, q -> q.get().pending())
        .tag("domain", domain)
        .strongReference(true)
        .register(registry);
    Gauge.builder("goldys.projection.inflight", queue, q -> q.get().inFlight())
        .tag("domain", domain)
        .strongReference(true)
        .register(registry);
    Gauge.builder("goldys.projection.failed", queue, q -> q.get().failed())
        .tag("domain", domain)
        .strongReference(true)
        .register(registry);
  }
}
