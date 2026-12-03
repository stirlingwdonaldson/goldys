package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.Set;
import org.springframework.scheduling.annotation.ScheduledAnnotationBeanPostProcessor;
import org.springframework.scheduling.config.FixedDelayTask;

final class ProjectionSchedulerIsolation {
  private ProjectionSchedulerIsolation() {}

  static void cancelRetries(ScheduledAnnotationBeanPostProcessor schedules) {
    var listeners =
        Set.of(
            PaymentProjectionListener.class,
            SaleItemProjectionListener.class,
            DeletedSaleProjectionListener.class,
            ReservationProjectionListener.class,
            ReceiptEvidenceProjectionListener.class);
    var expected =
        listeners.stream()
            .map(
                type ->
                    type.getName()
                        + (type == ReceiptEvidenceProjectionListener.class
                            ? ".flushPending"
                            : ".flushPendingDates"))
            .collect(java.util.stream.Collectors.toSet());
    var cancelled = new java.util.HashSet<String>();
    for (var scheduled : schedules.getScheduledTasks()) {
      if (expected.contains(scheduled.getTask().toString())) {
        assertThat(scheduled.getTask()).isInstanceOf(FixedDelayTask.class);
        assertThat(((FixedDelayTask) scheduled.getTask()).getInitialDelayDuration())
            .isEqualTo(Duration.ofHours(1));
        scheduled.cancel(false);
        cancelled.add(scheduled.getTask().toString());
      }
    }
    assertThat(cancelled).containsExactlyInAnyOrderElementsOf(expected);
  }
}
