package com.goldys.platform.reconciliation;

import com.goldys.platform.config.ProcessingRuntime;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProjectionAttemptAccounting {
  public enum Outcome {
    ACKNOWLEDGED,
    NOT_REQUIRED,
    FAILED
  }

  private final JdbcTemplate jdbc;
  private final ProcessingRuntime runtime;

  public ProjectionAttemptAccounting(JdbcTemplate jdbc, ProcessingRuntime runtime) {
    this.jdbc = jdbc;
    this.runtime = runtime;
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public UUID start(DatedProjectionQueue.Kind kind, LocalDate date, long generation) {
    return startRetained(kind.name(), date, generation);
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public UUID startReceipt(long generation) {
    return startRetained("RECEIPT_EVIDENCE", null, generation);
  }

  private UUID startRetained(String kind, LocalDate date, long generation) {
    UUID id = UUID.randomUUID();
    jdbc.update(
        """
        INSERT INTO projection_attempt(id,runtime_id,projection_kind,trading_date,target_generation,started_at)
        VALUES(?,?,?,?,?,clock_timestamp())
        """,
        id,
        runtime.retain(),
        kind,
        date,
        generation);
    return id;
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void acknowledged(UUID attempt) {
    finish(attempt, Outcome.ACKNOWLEDGED);
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void failed(UUID attempt) {
    finish(attempt, Outcome.FAILED);
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void notRequired(UUID attempt) {
    finish(attempt, Outcome.NOT_REQUIRED);
  }

  private void finish(UUID attempt, Outcome outcome) {
    jdbc.update(
        """
        INSERT INTO projection_attempt_outcome(attempt_id,outcome,recorded_at,failure_type)
        VALUES(?,?,clock_timestamp(),?) ON CONFLICT(attempt_id) DO NOTHING
        """,
        attempt,
        outcome.name(),
        outcome == Outcome.FAILED ? "PROJECTION_REFRESH_FAILED" : null);
  }
}
