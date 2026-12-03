package com.goldys.platform.reconciliation;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.binder.MeterBinder;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;

/**
 * Observes deferred work independently of acquisition run status. Counts are local to this process
 * and cover only these four asynchronous date queues; zero does not certify freshness.
 */
@Component
public class ProjectionQueueMetrics implements MeterBinder {
  private final SaleItemProjectionListener sales;
  private final ReservationProjectionListener reservations;
  private final DeletedSaleProjectionListener deleted;
  private final PaymentProjectionListener payments;

  public ProjectionQueueMetrics(
      SaleItemProjectionListener sales,
      ReservationProjectionListener reservations,
      DeletedSaleProjectionListener deleted,
      PaymentProjectionListener payments) {
    this.sales = sales;
    this.reservations = reservations;
    this.deleted = deleted;
    this.payments = payments;
  }

  @Override
  public void bindTo(MeterRegistry registry) {
    bind(registry, "sale_items", sales::projectionQueue);
    bind(registry, "reservations", reservations::projectionQueue);
    bind(registry, "deleted_sales", deleted::projectionQueue);
    bind(registry, "payments", payments::projectionQueue);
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
