package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class ReceiptProjectionMetricsTest {
  @Test
  void durableGenerationsDrivePendingAndFailedWithoutInventingInFlight() {
    var state = new AtomicReference<>(new ReceiptEvidenceProjectionQueue.Snapshot(2, 1, null));
    var registry = new SimpleMeterRegistry();
    ProjectionQueueMetrics.bindReceipt(registry, state::get);
    assertThat(
            registry
                .get("goldys.projection.pending")
                .tag("domain", "receipt_evidence")
                .gauge()
                .value())
        .isEqualTo(1);
    assertThat(
            registry
                .get("goldys.projection.failed")
                .tag("domain", "receipt_evidence")
                .gauge()
                .value())
        .isZero();
    assertThat(
            registry.find("goldys.projection.inflight").tag("domain", "receipt_evidence").gauge())
        .isNull();
    state.set(new ReceiptEvidenceProjectionQueue.Snapshot(3, 1, 2L));
    assertThat(
            registry
                .get("goldys.projection.failed")
                .tag("domain", "receipt_evidence")
                .gauge()
                .value())
        .isEqualTo(1);
    state.set(new ReceiptEvidenceProjectionQueue.Snapshot(3, 2, 2L));
    assertThat(
            registry
                .get("goldys.projection.pending")
                .tag("domain", "receipt_evidence")
                .gauge()
                .value())
        .isEqualTo(1);
    assertThat(
            registry
                .get("goldys.projection.failed")
                .tag("domain", "receipt_evidence")
                .gauge()
                .value())
        .isZero();
    state.set(new ReceiptEvidenceProjectionQueue.Snapshot(3, 3, null));
    assertThat(
            registry
                .get("goldys.projection.pending")
                .tag("domain", "receipt_evidence")
                .gauge()
                .value())
        .isZero();
  }
}
