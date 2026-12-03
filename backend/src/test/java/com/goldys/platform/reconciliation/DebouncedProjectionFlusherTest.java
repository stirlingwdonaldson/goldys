package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;

class DebouncedProjectionFlusherTest {

  @Test
  void concurrentFlushReturnsWhileDateIsOwnedAndPreservesReenqueue() throws Exception {
    var flusher = new DebouncedProjectionFlusher();
    var date = LocalDate.of(2026, 9, 23);
    var started = new CountDownLatch(1);
    var release = new CountDownLatch(1);
    var recomputes = new AtomicInteger();
    var completed = new AtomicInteger();
    flusher.enqueue(date);
    try (var executor = Executors.newSingleThreadExecutor()) {
      var scheduled =
          executor.submit(
              () ->
                  flusher.flush(
                      d -> {
                        recomputes.incrementAndGet();
                        started.countDown();
                        try {
                          if (!release.await(10, TimeUnit.SECONDS))
                            throw new AssertionError("Timed out waiting to finish projection");
                        } catch (InterruptedException e) {
                          Thread.currentThread().interrupt();
                          throw new AssertionError(e);
                        }
                        completed.incrementAndGet();
                      }));
      try {
        assertThat(started.await(10, TimeUnit.SECONDS)).isTrue();
        flusher.enqueue(date);
        flusher.flush(d -> recomputes.incrementAndGet());
        assertThat(recomputes).hasValue(1);
        assertThat(completed).hasValue(0);
        assertThat(scheduled.isDone()).isFalse();
        assertThat(flusher.snapshot()).isEqualTo(new ProjectionQueueSnapshot(1, 1, 0));
      } finally {
        release.countDown();
      }
      scheduled.get(10, TimeUnit.SECONDS);
      assertThat(completed).hasValue(1);
      assertThat(flusher.snapshot()).isEqualTo(new ProjectionQueueSnapshot(1, 0, 0));
      flusher.flush(d -> recomputes.incrementAndGet());
      assertThat(recomputes).hasValue(2);
      assertThat(flusher.snapshot()).isEqualTo(new ProjectionQueueSnapshot(0, 0, 0));
    }
  }

  @Test
  void gaugesDistinguishDelayedFailedRetryAndIdleWithoutFalseZeroInFlight() {
    var flusher = new DebouncedProjectionFlusher();
    var registry = new io.micrometer.core.instrument.simple.SimpleMeterRegistry();
    ProjectionQueueMetrics.bind(registry, "test", flusher::snapshot);
    java.util.function.Function<String, Double> gauge =
        name -> registry.get("goldys.projection." + name).tag("domain", "test").gauge().value();
    flusher.enqueue(LocalDate.of(2026, 12, 1));
    assertThat(gauge.apply("pending")).isEqualTo(1);
    flusher.flush(
        date -> {
          assertThat(gauge.apply("inflight")).isEqualTo(1);
          assertThat(gauge.apply("pending")).isZero();
          throw new IllegalStateException("synthetic failure");
        });
    assertThat(gauge.apply("failed")).isEqualTo(1);
    assertThat(gauge.apply("pending")).isEqualTo(1);
    assertThat(gauge.apply("inflight")).isZero();
    flusher.flush(
        date -> {
          assertThat(gauge.apply("inflight")).isEqualTo(1);
          assertThat(gauge.apply("failed")).isEqualTo(1);
        });
    assertThat(gauge.apply("failed")).isZero();
    assertThat(gauge.apply("pending")).isZero();
    assertThat(gauge.apply("inflight")).isZero();
  }

  @Test
  void enqueueDuringRecomputeRemainsPendingAfterSuccessfulFlush() {
    var flusher = new DebouncedProjectionFlusher();
    var date = LocalDate.of(2026, 12, 1);
    flusher.enqueue(date);
    flusher.flush(d -> flusher.enqueue(d));
    assertThat(flusher.snapshot().pending()).isEqualTo(1);
    flusher.flush(d -> {});
    assertThat(flusher.snapshot().pending()).isZero();
  }

  @Test
  void aFailingRecomputeRequeuesItsDateWithoutDroppingOthers() {
    DebouncedProjectionFlusher flusher = new DebouncedProjectionFlusher();
    LocalDate a = LocalDate.of(2026, 9, 13);
    LocalDate b = LocalDate.of(2026, 9, 14);
    LocalDate c = LocalDate.of(2026, 9, 15);
    flusher.enqueue(a);
    flusher.enqueue(b);
    flusher.enqueue(c);

    List<LocalDate> recomputed = new ArrayList<>();
    flusher.flush(
        date -> {
          if (date.equals(b)) {
            throw new IllegalStateException("boom");
          }
          recomputed.add(date);
        });

    assertThat(recomputed).containsExactlyInAnyOrder(a, c);

    flusher.flush(recomputed::add);
    assertThat(recomputed).containsExactlyInAnyOrder(a, b, c);
  }

  @Test
  void emptyFlushIsANoOp() {
    DebouncedProjectionFlusher flusher = new DebouncedProjectionFlusher();
    List<LocalDate> recomputed = new ArrayList<>();

    flusher.flush(recomputed::add);

    assertThat(recomputed).isEmpty();
  }
}
