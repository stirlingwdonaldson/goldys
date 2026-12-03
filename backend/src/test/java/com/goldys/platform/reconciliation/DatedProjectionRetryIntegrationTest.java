package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.*;

import com.goldys.platform.canonical.*;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.time.LocalDate;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest(
    properties = {
      "app.projection.dated-retry-initial-delay=3600000",
      "app.projection.receipt-retry-initial-delay=3600000"
    })
@Import(PostgresContainerConfiguration.class)
class DatedProjectionRetryIntegrationTest {
  private static final LocalDate DATE = LocalDate.of(2026, 10, 26);

  @Autowired
  org.springframework.scheduling.annotation.ScheduledAnnotationBeanPostProcessor schedules;

  @Autowired DatedProjectionQueue queue;
  @Autowired DatedProjectionPublisher publication;
  @Autowired DatedProjectionWorker worker;
  @Autowired JdbcTemplate jdbc;
  @Autowired ApplicationEventPublisher events;
  @Autowired PlatformTransactionManager transactions;

  @BeforeEach
  void clean() {
    ProjectionSchedulerIsolation.cancelRetries(schedules);
    jdbc.execute("TRUNCATE dated_projection_state");
    jdbc.execute(
        "CREATE TABLE IF NOT EXISTS projection_retry_probe(id integer PRIMARY KEY,value integer NOT NULL)");
    jdbc.execute("TRUNCATE projection_retry_probe");
    jdbc.update("INSERT INTO projection_retry_probe VALUES(1,0)");
  }

  private void request(DatedProjectionQueue.Kind kind, LocalDate date) {
    new TransactionTemplate(transactions).executeWithoutResult(status -> queue.request(kind, date));
  }

  @ParameterizedTest
  @EnumSource(DatedProjectionQueue.Kind.class)
  void allCanonicalEventKindsEnqueueInTheOriginalTransactionAndRollbackTogether(
      DatedProjectionQueue.Kind kind) {
    new TransactionTemplate(transactions)
        .executeWithoutResult(
            status -> {
              events.publishEvent(event(kind, DATE));
              status.setRollbackOnly();
            });
    assertThat(queue.pending(kind, 100)).isEmpty();
    new TransactionTemplate(transactions)
        .executeWithoutResult(status -> events.publishEvent(event(kind, DATE)));
    assertThat(queue.pending(kind, 100))
        .containsExactly(new DatedProjectionQueue.Pending(kind, DATE, 1));
    assertThat(queue.health(kind, DATE, DATE).oldestPendingDate()).isEqualTo(DATE);
    assertThatThrownBy(() -> queue.request(kind, DATE))
        .isInstanceOf(org.springframework.transaction.IllegalTransactionStateException.class);
  }

  @Test
  void failedSqlRollsBackProjectionWritesButRetainsSafeFailureAndNewWorkerRetries() {
    var kind = DatedProjectionQueue.Kind.PAYMENTS;
    request(kind, DATE);
    worker.flush(
        kind,
        date -> {
          jdbc.update("UPDATE projection_retry_probe SET value=value+1");
          jdbc.execute("SELECT 1/0");
        });
    assertThat(probe()).isZero();
    var failed = queue.health(kind, DATE, DATE);
    assertThat(failed.pending()).isEqualTo(1);
    assertThat(failed.failed()).isEqualTo(1);
    assertThat(failed.oldestPendingAt()).isNotNull();
    assertThat(failed.lastPublishedAt()).isNull();
    assertThat(
            jdbc.queryForObject(
                "SELECT last_failure_type FROM dated_projection_state", String.class))
        .isEqualTo("PROJECTION_REFRESH_FAILED");
    new DatedProjectionWorker(queue, publication)
        .flush(kind, date -> jdbc.update("UPDATE projection_retry_probe SET value=value+1"));
    assertThat(probe()).isEqualTo(1);
    var recovered = queue.health(kind, DATE, DATE);
    assertThat(recovered.pending()).isZero();
    assertThat(recovered.failed()).isZero();
    assertThat(recovered.lastPublishedAt()).isNotNull();
    assertThat(recovered.oldestPendingAt()).isNull();
  }

  @Test
  void oldGenerationCannotAcknowledgeNewerWorkOrRestoreAnObsoleteFailure() {
    var kind = DatedProjectionQueue.Kind.SALE_ITEMS;
    request(kind, DATE);
    var original = queue.pending(kind, 1).getFirst();
    request(kind, DATE);
    assertThat(
            publication.publish(
                original, date -> jdbc.update("UPDATE projection_retry_probe SET value=value+1")))
        .isTrue();
    assertThat(queue.pending(kind, 1))
        .containsExactly(new DatedProjectionQueue.Pending(kind, DATE, 2));
    assertThat(
            publication.publish(
                original,
                date -> {
                  throw new AssertionError("Already published generation must not execute");
                }))
        .isFalse();
    worker.flush(kind, date -> jdbc.update("UPDATE projection_retry_probe SET value=value+1"));
    queue.failed(original);
    assertThat(queue.health(kind, DATE, DATE).pending()).isZero();
    assertThat(queue.health(kind, DATE, DATE).failed()).isZero();
    assertThat(probe()).isEqualTo(2);
  }

  @RepeatedTest(5)
  void concurrentWorkersSerializeTheSameDateAndConcurrentRequestRemainsPending() throws Exception {
    var kind = DatedProjectionQueue.Kind.RESERVATIONS;
    request(kind, DATE);
    var work = queue.pending(kind, 1).getFirst();
    var entered = new CountDownLatch(1);
    var release = new CountDownLatch(1);
    try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
      var first =
          executor.submit(
              () ->
                  publication.publish(
                      work,
                      date -> {
                        entered.countDown();
                        try {
                          if (!release.await(20, TimeUnit.SECONDS))
                            throw new IllegalStateException("Test worker timed out");
                        } catch (InterruptedException failure) {
                          Thread.currentThread().interrupt();
                          throw new IllegalStateException(failure);
                        }
                        jdbc.update("UPDATE projection_retry_probe SET value=value+1");
                      }));
      assertThat(entered.await(20, TimeUnit.SECONDS)).isTrue();
      try {
        var duplicate =
            executor.submit(
                () ->
                    publication.publish(
                        work,
                        date -> {
                          throw new AssertionError("Locked work executed twice");
                        }));
        var next = executor.submit(() -> request(kind, DATE));
        release.countDown();
        assertThat(first.get(20, TimeUnit.SECONDS)).isTrue();
        assertThat(duplicate.get(20, TimeUnit.SECONDS)).isFalse();
        next.get(20, TimeUnit.SECONDS);
      } finally {
        release.countDown();
      }
    }
    assertThat(probe()).isEqualTo(1);
    assertThat(queue.pending(kind, 1))
        .containsExactly(new DatedProjectionQueue.Pending(kind, DATE, 2));
  }

  @RepeatedTest(5)
  void canonicalRowLockThenEnqueueDoesNotDeadlockWorkerPlainCanonicalRead() throws Exception {
    var kind = DatedProjectionQueue.Kind.SALE_ITEMS;
    request(kind, DATE);
    var work = queue.pending(kind, 1).getFirst();
    var sourceHeld = new CountDownLatch(1);
    var queueHeld = new CountDownLatch(1);
    var writerTrying = new CountDownLatch(1);
    try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
      var writer =
          executor.submit(
              () ->
                  new TransactionTemplate(transactions)
                      .executeWithoutResult(
                          status -> {
                            jdbc.execute("SET LOCAL lock_timeout='5s'");
                            jdbc.queryForObject(
                                "SELECT value FROM projection_retry_probe WHERE id=1 FOR UPDATE",
                                Integer.class);
                            sourceHeld.countDown();
                            await(queueHeld);
                            writerTrying.countDown();
                            queue.request(kind, DATE);
                          }));
      assertThat(sourceHeld.await(10, TimeUnit.SECONDS)).isTrue();
      try {
        assertThat(
                publication.publish(
                    work,
                    date -> {
                      queueHeld.countDown();
                      await(writerTrying);
                      jdbc.execute("SET LOCAL lock_timeout='5s'");
                      assertThat(
                              jdbc.queryForObject(
                                  "SELECT value FROM projection_retry_probe WHERE id=1",
                                  Integer.class))
                          .isZero();
                    }))
            .isTrue();
        writer.get(10, TimeUnit.SECONDS);
      } finally {
        queueHeld.countDown();
      }
    }
    assertThat(queue.pending(kind, 1))
        .containsExactly(new DatedProjectionQueue.Pending(kind, DATE, 2));
  }

  private static void await(CountDownLatch latch) {
    try {
      if (!latch.await(10, TimeUnit.SECONDS))
        throw new IllegalStateException("Test interleaving timed out");
    } catch (InterruptedException failure) {
      Thread.currentThread().interrupt();
      throw new IllegalStateException(failure);
    }
  }

  @Test
  void batchesAreBoundedAndFailedOldDatesDoNotStarveNewerIndependentDates() {
    var kind = DatedProjectionQueue.Kind.DELETED_SALES;
    for (int n = 0; n < 30; n++) request(kind, DATE.plusDays(n));
    var firstCalls = new AtomicInteger();
    worker.flush(
        kind,
        date -> {
          firstCalls.incrementAndGet();
          throw new IllegalStateException("private source text");
        });
    assertThat(firstCalls).hasValue(25);
    assertThat(queue.health(kind, DATE, DATE.plusDays(9)).pending()).isEqualTo(10);
    var retried = new java.util.ArrayList<LocalDate>();
    worker.flush(kind, retried::add);
    assertThat(retried).hasSize(25).contains(DATE.plusDays(29));
    assertThat(queue.health(kind, null, null).pending()).isEqualTo(5);
    assertThat(queue.health(kind, null, null).failed()).isEqualTo(5);
  }

  @RepeatedTest(5)
  void oppositeMovedDateTransactionsEnqueueInSortedOrderWithoutDeadlock() throws Exception {
    var kind = DatedProjectionQueue.Kind.RESERVATIONS;
    request(kind, DATE);
    request(kind, DATE.plusDays(1));
    var bothReady = new CountDownLatch(2);
    try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
      var first = executor.submit(() -> movedDates(kind, DATE, DATE.plusDays(1), bothReady));
      var second = executor.submit(() -> movedDates(kind, DATE.plusDays(1), DATE, bothReady));
      first.get(15, TimeUnit.SECONDS);
      second.get(15, TimeUnit.SECONDS);
    }
    assertThat(queue.pending(kind, 10))
        .containsExactly(
            new DatedProjectionQueue.Pending(kind, DATE, 3),
            new DatedProjectionQueue.Pending(kind, DATE.plusDays(1), 3));
  }

  private void movedDates(
      DatedProjectionQueue.Kind kind, LocalDate oldDate, LocalDate newDate, CountDownLatch ready) {
    new TransactionTemplate(transactions)
        .executeWithoutResult(
            status -> {
              jdbc.execute("SET LOCAL lock_timeout='5s'");
              events.publishEvent(event(kind, oldDate));
              events.publishEvent(event(kind, newDate));
              ready.countDown();
              await(ready);
            });
  }

  @Test
  void coalescingIsPerTransactionAndCommittedInnerRequestsSurviveOuterRollback() {
    var kind = DatedProjectionQueue.Kind.PAYMENTS;
    new TransactionTemplate(transactions)
        .executeWithoutResult(
            status -> {
              queue.request(kind, DATE);
              queue.request(kind, DATE);
            });
    assertThat(queue.pending(kind, 10))
        .containsExactly(new DatedProjectionQueue.Pending(kind, DATE, 1));
    new TransactionTemplate(transactions)
        .executeWithoutResult(
            status -> {
              queue.request(kind, DATE);
              var inner = new TransactionTemplate(transactions);
              inner.setPropagationBehavior(
                  org.springframework.transaction.TransactionDefinition.PROPAGATION_REQUIRES_NEW);
              inner.executeWithoutResult(innerStatus -> queue.request(kind, DATE.plusDays(1)));
              status.setRollbackOnly();
            });
    assertThat(queue.pending(kind, 10))
        .containsExactly(
            new DatedProjectionQueue.Pending(kind, DATE, 1),
            new DatedProjectionQueue.Pending(kind, DATE.plusDays(1), 1));
  }

  @Test
  void enqueueSqlFailureBeforeCommitRollsBackAllRequestsAndBusinessWrites() {
    var kind = DatedProjectionQueue.Kind.SALE_ITEMS;
    jdbc.execute(
        "ALTER TABLE dated_projection_state ADD CONSTRAINT projection_retry_test_reject CHECK (trading_date<>DATE '2026-10-27')");
    try {
      assertThatThrownBy(
              () ->
                  new TransactionTemplate(transactions)
                      .executeWithoutResult(
                          status -> {
                            jdbc.update("UPDATE projection_retry_probe SET value=value+1");
                            queue.request(kind, DATE);
                            queue.request(kind, DATE.plusDays(1));
                          }))
          .hasMessageContaining("projection_retry_test_reject");
      assertThat(queue.pending(kind, 10)).isEmpty();
      assertThat(probe()).isZero();
    } finally {
      jdbc.execute(
          "ALTER TABLE dated_projection_state DROP CONSTRAINT projection_retry_test_reject");
    }
  }

  private int probe() {
    return jdbc.queryForObject(
        "SELECT value FROM projection_retry_probe WHERE id=1", Integer.class);
  }

  private static Object event(DatedProjectionQueue.Kind kind, LocalDate date) {
    return switch (kind) {
      case PAYMENTS -> new PaymentRecorded(date);
      case SALE_ITEMS -> new SaleItemRecorded(date);
      case DELETED_SALES -> new DeletedSaleRecorded(date);
      case RESERVATIONS -> new ReservationRecorded(date);
    };
  }
}
