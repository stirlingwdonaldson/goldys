package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;

import com.goldys.platform.canonical.ReceiptEvidenceRecorded;
import com.goldys.platform.canonical.ReceiptImportScope;
import com.goldys.platform.connectors.lightspeed.LightspeedReceiptEvidenceIngestService;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest(
    properties = {
      "app.projection.receipt-retry-initial-delay=3600000",
      "app.projection.dated-retry-initial-delay=3600000"
    })
@Import(PostgresContainerConfiguration.class)
class ReceiptEvidenceProjectionRetryIntegrationTest {
  @Autowired
  org.springframework.scheduling.annotation.ScheduledAnnotationBeanPostProcessor schedules;

  @MockitoSpyBean JdbcTemplate jdbc;
  @Autowired ProjectionAttemptAccounting attempts;
  @Autowired LightspeedReceiptEvidenceIngestService ingestion;
  @Autowired ReceiptEvidenceProjectionQueue queue;
  @Autowired ApplicationEventPublisher publisher;
  @Autowired PlatformTransactionManager transactionManager;
  @MockitoSpyBean ReceiptEvidenceProjector projector;

  @BeforeEach
  void clean() {
    ProjectionSchedulerIsolation.cancelRetries(schedules);
    reset(projector, jdbc);
    jdbc.update(
        "UPDATE receipt_evidence_projection_state SET requested_generation=0, published_generation=0, last_published_at=null, first_pending_at=null, last_attempt_at=null, attempt_count=0, last_failure_type=null, last_failure_generation=null");
  }

  @Test
  void rollbackRemovesRequestAndCommitSurvivesRefreshFailureThenRetries() {
    var historyFrom = java.sql.Timestamp.from(java.time.Instant.now());
    var transaction = new TransactionTemplate(transactionManager);
    transaction.executeWithoutResult(
        status -> {
          publisher.publishEvent(new ReceiptEvidenceRecorded(UUID.randomUUID()));
          status.setRollbackOnly();
        });
    assertThat(generation("requested_generation")).isZero();
    assertThat(queue.snapshot()).isEqualTo(new ReceiptEvidenceProjectionQueue.Snapshot(0, 0, null));
    doThrow(new IllegalStateException("injected refresh failure")).when(projector).recomputeAll();
    transaction.executeWithoutResult(
        status -> publisher.publishEvent(new ReceiptEvidenceRecorded(UUID.randomUUID())));
    assertThat(generation("requested_generation")).isEqualTo(1);
    assertThat(generation("published_generation")).isZero();
    assertThat(queue.snapshot().pending()).isEqualTo(1);
    assertThat(queue.snapshot().failed()).isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "SELECT last_failure_type FROM receipt_evidence_projection_state", String.class))
        .isEqualTo("PROJECTION_REFRESH_FAILED");
    assertThat(generation("attempt_count")).isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "SELECT first_pending_at IS NOT NULL AND last_attempt_at IS NOT NULL FROM receipt_evidence_projection_state",
                Boolean.class))
        .isTrue();
    reset(projector);
    queue.flush();
    assertThat(generation("published_generation")).isEqualTo(1);
    assertThat(generation("attempt_count")).isEqualTo(2);
    assertThat(queue.snapshot().pending()).isZero();
    assertThat(queue.snapshot().failed()).isZero();
    assertThat(
            jdbc.queryForList(
                """
        SELECT o.outcome FROM projection_attempt a JOIN projection_attempt_outcome o ON o.attempt_id=a.id
        WHERE a.projection_kind='RECEIPT_EVIDENCE' AND a.started_at>=? ORDER BY a.started_at,a.id
        """,
                String.class,
                historyFrom))
        .containsExactly("FAILED", "ACKNOWLEDGED");
    assertThat(
            jdbc.queryForObject(
                "SELECT first_pending_at IS NULL AND last_failure_type IS NULL AND last_published_at IS NOT NULL FROM receipt_evidence_projection_state",
                Boolean.class))
        .isTrue();
  }

  @Test
  void requestCommittedDuringRefreshRemainsPendingAndNewWorkerRetriesIt() {
    new TransactionTemplate(transactionManager).executeWithoutResult(status -> queue.request());
    doAnswer(
            call -> {
              var independent = new TransactionTemplate(transactionManager);
              independent.setPropagationBehavior(
                  org.springframework.transaction.TransactionDefinition.PROPAGATION_REQUIRES_NEW);
              independent.executeWithoutResult(status -> queue.request());
              return null;
            })
        .when(projector)
        .recomputeAll();
    queue.flush();
    assertThat(generation("requested_generation")).isEqualTo(2);
    assertThat(generation("published_generation")).isEqualTo(1);
    reset(projector);
    new TransactionTemplate(transactionManager)
        .executeWithoutResult(
            status -> new ReceiptEvidenceProjectionQueue(jdbc, projector, attempts).flush());
    assertThat(generation("published_generation")).isEqualTo(2);
  }

  @Test
  void refreshFailureRollsBackEarlierMaterializedViewAndRetryPublishesCanonicalEvidence() {
    long before =
        jdbc.queryForObject("SELECT count(*) FROM canonical_receipt_evidence_batch", Long.class);
    doThrow(new IllegalStateException("injected second-view failure"))
        .when(jdbc)
        .execute("refresh materialized view concurrently resolved_receipt_mapping");
    var date = LocalDate.of(2026, 10, 29);
    ingestion.ingest(
        ("Sales Data Receipt Line ID,Saleline Payments Sale Number,Site Numeric ID,Sales Data Sale Closed Date\natomic-retry-line,atomic-retry-receipt,96181,2026-10-29\n")
            .getBytes(StandardCharsets.UTF_8),
        new ReceiptImportScope(96181, "Goldy's Tavern", date, date),
        true);
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM canonical_receipt_evidence_batch", Long.class))
        .isEqualTo(before + 1);
    assertThat(generation("requested_generation")).isEqualTo(1);
    assertThat(generation("published_generation")).isZero();
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM resolved_receipt_mapping_claim WHERE receipt_line_id='atomic-retry-line'",
                Long.class))
        .isZero();
    org.mockito.Mockito.doCallRealMethod()
        .when(jdbc)
        .execute("refresh materialized view concurrently resolved_receipt_mapping");
    queue.flush();
    assertThat(generation("published_generation")).isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM resolved_receipt_mapping WHERE receipt_line_id='atomic-retry-line'",
                Long.class))
        .isEqualTo(1);
  }

  @Test
  void committedRefreshSurvivesAcknowledgementFailureAndPendingWorkRetriesSafely() {
    doThrow(new IllegalStateException("hold initial refresh")).when(projector).recomputeAll();
    var date = LocalDate.of(2026, 10, 30);
    ingestion.ingest(
        ("Sales Data Receipt Line ID,Saleline Payments Sale Number,Site Numeric ID,Sales Data Sale Closed Date\nack-retry-line,ack-retry-receipt,96181,2026-10-30\n")
            .getBytes(StandardCharsets.UTF_8),
        new ReceiptImportScope(96181, "Goldy's Tavern", date, date),
        true);
    reset(projector);
    doAnswer(
            call -> {
              String sql = call.getArgument(0);
              if (sql.contains("SET published_generation = greatest")) {
                throw new org.springframework.dao.DataAccessResourceFailureException(
                    "injected acknowledgement failure");
              }
              return call.callRealMethod();
            })
        .when(jdbc)
        .update(
            org.mockito.ArgumentMatchers.anyString(),
            org.mockito.ArgumentMatchers.any(Object[].class));
    org.assertj.core.api.Assertions.assertThatThrownBy(queue::flush)
        .isInstanceOf(org.springframework.dao.DataAccessResourceFailureException.class);
    assertThat(generation("requested_generation")).isEqualTo(1);
    assertThat(generation("published_generation")).isZero();
    assertThat(queue.snapshot().pending()).isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM resolved_receipt_mapping WHERE receipt_line_id='ack-retry-line'",
                Long.class))
        .isEqualTo(1);
    reset(jdbc);
    queue.flush();
    assertThat(queue.snapshot().pending()).isZero();
    assertThat(queue.snapshot().failed()).isZero();
    assertThat(generation("published_generation")).isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM resolved_receipt_mapping WHERE receipt_line_id='ack-retry-line'",
                Long.class))
        .isEqualTo(1);
  }

  private long generation(String column) {
    return jdbc.queryForObject(
        "SELECT " + column + " FROM receipt_evidence_projection_state WHERE singleton=true",
        Long.class);
  }
}
