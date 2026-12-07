package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;

import com.goldys.platform.canonical.*;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

@SpringBootTest(
    properties = {
      "app.projection.dated-retry-initial-delay=3600000",
      "app.projection.receipt-retry-initial-delay=3600000"
    })
@Import(PostgresContainerConfiguration.class)
class ProjectionRebuildSerializationIntegrationTest {
  @Autowired
  org.springframework.scheduling.annotation.ScheduledAnnotationBeanPostProcessor schedules;

  @Autowired JdbcTemplate jdbc;
  @Autowired CanonicalPaymentIngest ingestion;
  @Autowired PaymentProjector projector;
  @Autowired DatedProjectionWorker worker;
  @Autowired DatedProjectionQueue queue;
  @MockitoSpyBean CanonicalPaymentQuery canonical;

  @BeforeEach
  void isolateRetries() {
    ProjectionSchedulerIsolation.cancelRetries(schedules);
  }

  @RepeatedTest(5)
  void pausedFullRebuildCannotOverwriteNewerPublishedAndAcknowledgedFacts() throws Exception {
    jdbc.execute("TRUNCATE canonical_payment,resolved_payment_day,dated_projection_state");
    LocalDate date = LocalDate.of(2026, 10, 26);
    payment(date, "10");
    var readA = new CountDownLatch(1);
    var releaseA = new CountDownLatch(1);
    var pause = new AtomicBoolean(true);
    doAnswer(
            call -> {
              Object snapshot = call.callRealMethod();
              if (pause.compareAndSet(true, false)) {
                assertThat((List<PaymentView>) snapshot)
                    .singleElement()
                    .satisfies(v -> assertThat(v.amount()).isEqualByComparingTo("10"));
                readA.countDown();
                if (!releaseA.await(20, TimeUnit.SECONDS))
                  throw new IllegalStateException("Full rebuild test timed out");
              }
              return snapshot;
            })
        .when(canonical)
        .currentPaymentsForDates(any());
    try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
      var full = executor.submit(projector::recomputeAll);
      assertThat(readA.await(10, TimeUnit.SECONDS)).isTrue();
      try {
        payment(date, "20");
        var publication =
            executor.submit(
                () -> worker.flush(DatedProjectionQueue.Kind.PAYMENTS, projector::recompute));
        awaitBlockedAdvisoryLock();
        assertThat(
                jdbc.queryForObject(
                    "SELECT requested_generation FROM dated_projection_state WHERE projection_kind='PAYMENTS'",
                    Long.class))
            .isEqualTo(2);
        assertThat(
                jdbc.queryForObject(
                    "SELECT published_generation FROM dated_projection_state WHERE projection_kind='PAYMENTS'",
                    Long.class))
            .isZero();
        releaseA.countDown();
        full.get(10, TimeUnit.SECONDS);
        publication.get(10, TimeUnit.SECONDS);
      } finally {
        releaseA.countDown();
      }
    }
    assertThat(
            jdbc.queryForObject(
                "SELECT amount FROM resolved_payment_day WHERE trading_date=?",
                BigDecimal.class,
                date))
        .isEqualByComparingTo("30");
    assertThat(queue.health(DatedProjectionQueue.Kind.PAYMENTS, date, date).pending()).isZero();
    assertThat(
            jdbc.queryForObject(
                "SELECT published_generation FROM dated_projection_state WHERE projection_kind='PAYMENTS'",
                Long.class))
        .isEqualTo(2);
  }

  private void awaitBlockedAdvisoryLock() {
    long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
    do {
      if (jdbc.queryForObject(
              "SELECT count(*) FROM pg_locks WHERE locktype='advisory' AND NOT granted",
              Integer.class)
          > 0) return;
      java.util.concurrent.locks.LockSupport.parkNanos(TimeUnit.MILLISECONDS.toNanos(10));
    } while (System.nanoTime() < deadline);
    throw new AssertionError(
        "Expected a database-blocked projection writer before releasing the full rebuild");
  }

  private void payment(LocalDate date, String amount) {
    UUID run = UUID.randomUUID(), raw = UUID.randomUUID();
    jdbc.update(
        "INSERT INTO ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) VALUES(?,'LIGHTSPEED','serialization-test','SUCCESS',now(),1,1)",
        run);
    jdbc.update(
        "INSERT INTO raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,fetcher_identity,fetched_at) VALUES(?,?,'LIGHTSPEED','FILE_EXPORT','application/json',?,?,1,'serialization-test',now())",
        raw,
        run,
        new byte[] {1},
        "0".repeat(64));
    ingestion.record(
        new PaymentInput(
            "LIGHTSPEED",
            date,
            "serialization-sale-" + amount,
            "CASH",
            "Cash",
            "4",
            null,
            null,
            new BigDecimal(amount),
            BigDecimal.ZERO,
            new BigDecimal(amount),
            BigDecimal.ZERO,
            1,
            0,
            "Reconciled",
            null,
            null,
            null,
            null,
            "96181",
            null,
            raw));
  }
}
