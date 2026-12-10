package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class ProjectionQueueMetricsTest {
  @Test
  void gaugesDistinguishDelayedFailedRetryAndIdleWithoutFalseZeroInFlight() {
    var state = new AtomicReference<>(new ProjectionQueueSnapshot(1, 0, 0));
    var registry = new SimpleMeterRegistry();
    ProjectionQueueMetrics.bind(registry, "test", state::get);
    ProjectionQueueMetrics.bind(registry, "other", () -> new ProjectionQueueSnapshot(7, 8, 9));

    assertGauges(registry, 1, 0, 0);

    state.set(new ProjectionQueueSnapshot(0, 1, 0));
    assertGauges(registry, 0, 1, 0);

    state.set(new ProjectionQueueSnapshot(1, 0, 1));
    assertGauges(registry, 1, 0, 1);

    state.set(new ProjectionQueueSnapshot(0, 1, 1));
    assertGauges(registry, 0, 1, 1);

    state.set(new ProjectionQueueSnapshot(0, 0, 0));
    assertGauges(registry, 0, 0, 0);
  }

  private static void assertGauges(
      SimpleMeterRegistry registry, int pending, int inFlight, int failed) {
    assertThat(gauge(registry, "pending")).isEqualTo(pending);
    assertThat(gauge(registry, "inflight")).isEqualTo(inFlight);
    assertThat(gauge(registry, "failed")).isEqualTo(failed);
  }

  private static double gauge(SimpleMeterRegistry registry, String name) {
    return registry.get("goldys.projection." + name).tag("domain", "test").gauge().value();
  }
}
