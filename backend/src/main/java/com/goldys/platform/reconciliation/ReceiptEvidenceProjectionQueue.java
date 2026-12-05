package com.goldys.platform.reconciliation;

import java.sql.Timestamp;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReceiptEvidenceProjectionQueue {
  private static final Logger log = LoggerFactory.getLogger(ReceiptEvidenceProjectionQueue.class);
  private final JdbcTemplate jdbc;
  private final ReceiptEvidenceProjector projector;
  private final ProjectionAttemptAccounting attempts;

  public ReceiptEvidenceProjectionQueue(
      JdbcTemplate jdbc, ReceiptEvidenceProjector projector, ProjectionAttemptAccounting attempts) {
    this.jdbc = jdbc;
    this.projector = projector;
    this.attempts = attempts;
  }

  public record Snapshot(
      long requestedGeneration, long publishedGeneration, Long failedGeneration) {
    public int pending() {
      return requestedGeneration > publishedGeneration ? 1 : 0;
    }

    public int failed() {
      return pending() > 0 && failedGeneration != null && failedGeneration > publishedGeneration
          ? 1
          : 0;
    }
  }

  public Snapshot snapshot() {
    return jdbc.queryForObject(
        """
        SELECT requested_generation,published_generation,last_failure_generation
        FROM receipt_evidence_projection_state WHERE singleton=true
        """,
        (row, number) ->
            new Snapshot(
                row.getLong("requested_generation"),
                row.getLong("published_generation"),
                row.getObject("last_failure_generation", Long.class)));
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void request() {
    int requested =
        jdbc.update(
            """
        UPDATE receipt_evidence_projection_state
        SET first_pending_at = CASE WHEN requested_generation = published_generation
              THEN CURRENT_TIMESTAMP ELSE first_pending_at END,
            requested_generation = requested_generation + 1
        WHERE singleton = true
        """);
    if (requested != 1) throw new IllegalStateException("Receipt projection state is unavailable");
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public synchronized void flush() {
    Long target =
        jdbc.queryForObject(
            """
        SELECT CASE WHEN requested_generation > published_generation THEN requested_generation END
        FROM receipt_evidence_projection_state WHERE singleton = true
        """,
            Long.class);
    if (target == null) return;
    Timestamp attemptedAt = Timestamp.from(Instant.now());
    var attempt = attempts.startReceipt(target);
    try {
      projector.recomputeAll();
    } catch (RuntimeException failure) {
      attempts.failed(attempt);
      jdbc.update(
          """
          UPDATE receipt_evidence_projection_state
          SET last_attempt_at = ?, attempt_count = attempt_count + 1,
              last_failure_type = 'PROJECTION_REFRESH_FAILED', last_failure_generation = ?
          WHERE singleton = true AND published_generation < ?
          """,
          attemptedAt,
          target,
          target);
      log.warn(
          "Receipt evidence projection remains pending after refresh failure ({})",
          failure.getClass().getSimpleName());
      return;
    }
    jdbc.update(
        """
        UPDATE receipt_evidence_projection_state
        SET published_generation = greatest(published_generation, ?),
            last_published_at = CURRENT_TIMESTAMP, last_attempt_at = ?,
            attempt_count = attempt_count + 1,
            first_pending_at = CASE WHEN requested_generation <= ? THEN NULL ELSE first_pending_at END,
            last_failure_type = CASE WHEN last_failure_generation <= ? THEN NULL ELSE last_failure_type END,
            last_failure_generation = CASE WHEN last_failure_generation <= ? THEN NULL ELSE last_failure_generation END
        WHERE singleton = true
        """,
        target,
        attemptedAt,
        target,
        target,
        target);
    attempts.acknowledged(attempt);
  }
}
