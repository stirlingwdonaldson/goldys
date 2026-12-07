package com.goldys.platform.reconciliation;

import java.time.LocalDate;
import java.util.function.Consumer;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DatedProjectionPublisher {
  private final JdbcTemplate jdbc;
  private final ProjectionWriteLock writeLock;
  private final ProjectionAttemptAccounting attempts;

  public DatedProjectionPublisher(
      JdbcTemplate jdbc, ProjectionWriteLock writeLock, ProjectionAttemptAccounting attempts) {
    this.jdbc = jdbc;
    this.writeLock = writeLock;
    this.attempts = attempts;
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public boolean publish(DatedProjectionQueue.Pending work, Consumer<LocalDate> recompute) {
    var attempt = attempts.start(work.kind(), work.date(), work.generation());
    org.springframework.transaction.support.TransactionSynchronizationManager
        .registerSynchronization(
            new org.springframework.transaction.support.TransactionSynchronization() {
              @Override
              public void afterCompletion(int status) {
                if (status == STATUS_ROLLED_BACK) attempts.failed(attempt);
              }
            });
    writeLock.acquire(work.kind());
    var rows =
        jdbc.query(
            """
        SELECT requested_generation FROM dated_projection_state
        WHERE projection_kind=? AND trading_date=? AND published_generation<?
        FOR UPDATE SKIP LOCKED
        """,
            (rs, row) -> rs.getLong(1),
            work.kind().name(),
            work.date(),
            work.generation());
    if (rows.isEmpty()) {
      attempts.notRequired(attempt);
      return false;
    }
    recompute.accept(work.date());
    jdbc.update(
        """
        UPDATE dated_projection_state SET published_generation=greatest(published_generation,?),
          last_attempt_at=CURRENT_TIMESTAMP,last_published_at=CURRENT_TIMESTAMP,attempt_count=attempt_count+1,
          first_pending_at=CASE WHEN requested_generation<=? THEN NULL ELSE first_pending_at END,
          last_failure_type=CASE WHEN last_failure_generation<=? THEN NULL ELSE last_failure_type END,
          last_failure_generation=CASE WHEN last_failure_generation<=? THEN NULL ELSE last_failure_generation END
        WHERE projection_kind=? AND trading_date=?
        """,
        work.generation(),
        work.generation(),
        work.generation(),
        work.generation(),
        work.kind().name(),
        work.date());
    attempts.acknowledged(attempt);
    return true;
  }
}
