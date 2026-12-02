package com.goldys.platform.ingestion;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Opens, annotates, and closes ingestion runs.
 *
 * <p>The terminal state is derived from recorded evidence — persisted payloads and recorded
 * failures — rather than guessed from an empty result, so "the connector broke" and "the source had
 * nothing new" stay distinguishable.
 */
@Service
class IngestionRunService {
  private final IngestionRunRepository runs;
  private final IngestionFailureRepository failures;
  private final IngestionStageRepository stages;
  private final RawRecordRepository rawRecords;

  IngestionRunService(
      IngestionRunRepository runs,
      IngestionFailureRepository failures,
      IngestionStageRepository stages,
      RawRecordRepository rawRecords) {
    this.runs = runs;
    this.failures = failures;
    this.stages = stages;
    this.rawRecords = rawRecords;
  }

  /**
   * {@code REQUIRES_NEW} so the {@code RUNNING} row commits immediately, independent of any
   * enclosing transaction (in particular {@link IngestionService#runConnector}'s advisory-lock
   * transaction): a concurrent caller that later acquires the lock must be able to see this row and
   * skip, and the asynchronous fetch must never run before its run row is committed.
   */
  @Transactional(propagation = Propagation.REQUIRES_NEW)
  UUID start(String sourceSystem, String connectorName, String inputWatermark, Instant startedAt) {
    return runs.save(IngestionRun.start(sourceSystem, connectorName, inputWatermark, startedAt))
        .id();
  }

  @Transactional
  void recordFetched(UUID ingestionRunId) {
    IngestionRun run = require(ingestionRunId);
    run.recordFetched();
    runs.save(run);
  }

  /**
   * Records a failure in its own transaction so it survives whatever happens to the rest of the
   * run. {@code detail} is operator-facing text and must never contain payload contents,
   * credentials, or tokens; {@code stackTrace} is exempt from that rule (see {@link
   * IngestionFailure}).
   */
  @Transactional
  void recordFailure(
      UUID ingestionRunId,
      String failureType,
      String detail,
      String stackTrace,
      Instant occurredAt) {
    IngestionRun run = require(ingestionRunId);
    failures.save(
        IngestionFailure.record(
            ingestionRunId, run.sourceSystem(), failureType, detail, stackTrace, occurredAt));
  }

  private void recordProcessingFailure(
      UUID runId, IngestionStageKind stage, Instant occurredAt, String detail) {
    IngestionRun run = require(runId);
    failures.save(
        IngestionFailure.record(
            runId,
            run.sourceSystem(),
            "PROCESSING_" + stage.name() + "_FAILED",
            detail,
            null,
            occurredAt));
    run.processingFailed(stage);
    runs.save(run);
  }

  /** Failed stage evidence commits together even if the canonical transaction rolls back. */
  @Transactional(propagation = Propagation.REQUIRES_NEW)
  void recordFailedStage(
      UUID rawId, IngestionStageKind stage, Instant at, boolean completePush, Throwable failure) {
    RawRecord record =
        rawRecords
            .findById(rawId)
            .orElseThrow(() -> new IllegalArgumentException("Unknown raw record " + rawId));
    // Acquire the run lock before child inserts can acquire FK key-share locks. Concurrent
    // failed stages must not both insert first and then deadlock while upgrading the parent lock.
    require(record.ingestionRunId());
    stages.save(
        IngestionStage.create(
            record.ingestionRunId(),
            record.sourceSystem(),
            record.fetcherIdentity(),
            stage,
            IngestionStageOutcome.FAILED,
            at));
    recordProcessingFailure(record.ingestionRunId(), stage, at, processingDetail(stage, failure));
    if (completePush || IngestionService.requiresProcessingStage(record.sourceRecordRef()))
      complete(record.ingestionRunId(), null, at);
  }

  private static String processingDetail(IngestionStageKind stage, Throwable failure) {
    String prefix = "Processing failed at " + stage.name();
    if (failure == null) return prefix;
    // Older parsers interpolate source values in messages. Only fixed reason text is safe here.
    if (failure instanceof ConnectorFetchException classified) {
      return prefix
          + ": "
          + switch (classified.failureType()) {
            case "UNSAFE_REPORT_GRAIN" ->
                "UNSAFE_REPORT_GRAIN; use the verified receipt-line report without payment joins";
            case "UNSAFE_DAILY_SALES_BASIS" ->
                "UNSAFE_DAILY_SALES_BASIS; use verified sale-closed dates instead of reconciliation dates";
            case "LEGACY_SALE_ITEM_REPLAY_WITHHELD" ->
                "LEGACY_SALE_ITEM_REPLAY_WITHHELD; review one retained raw ID with bounded insert-only recovery to preserve newer facts";
            case "CONNECTOR_SCHEMA_MISMATCH" ->
                "CONNECTOR_SCHEMA_MISMATCH; review retained report headers and required values before retrying";
            default -> "CLASSIFIED_SOURCE_FAILURE; review retained evidence before retrying";
          };
    }
    return prefix
        + ": PROCESSING_EXCEPTION; review server diagnostics and retained evidence before retrying";
  }

  /** A source qualification remains visible even when canonicalization succeeds. */
  @Transactional(propagation = Propagation.REQUIRES_NEW)
  void recordQualification(UUID runId, String type, String detail, Instant at) {
    IngestionRun run = require(runId);
    failures.save(IngestionFailure.record(runId, run.sourceSystem(), type, detail, null, at));
    run.qualify(detail);
    runs.save(run);
  }

  /** Closes the run and returns the terminal status it was given. */
  @Transactional
  IngestionStatus complete(UUID ingestionRunId, String outputWatermark, Instant completedAt) {
    IngestionRun run = require(ingestionRunId);
    // Idempotent: startup recovery can close a run while its asynchronous fetch is still finishing
    // on another instance. The second close must not throw or re-derive the terminal status.
    if (run.status() != IngestionStatus.RUNNING) {
      return run.status();
    }
    long failureCount = failures.countByIngestionRunId(ingestionRunId);

    IngestionStatus status;
    if (run.persistedCount() == 0 && failureCount > 0) {
      status = IngestionStatus.FAILED;
    } else if (failureCount > 0) {
      status = IngestionStatus.PARTIAL;
    } else if (run.persistedCount() == 0) {
      status = IngestionStatus.NO_NEW_DATA;
    } else {
      status = IngestionStatus.SUCCESS;
    }

    String failureSummary = failureCount == 0 ? null : failureCount + " failure(s) recorded";
    run.complete(status, outputWatermark, failureSummary, completedAt);
    runs.save(run);
    return status;
  }

  /**
   * Closes any run left {@code RUNNING} by a previous shutdown. The fetch now runs on a background
   * thread, so a crash mid-fetch would otherwise leave a run that no one will ever complete; this
   * marks each such run interrupted on the next boot. Returns how many runs were recovered.
   */
  @Transactional
  int recoverDanglingRuns(Instant now) {
    // Select IDs so locking/rechecking cannot reuse a stale managed RUNNING snapshot.
    var dangling = runs.findIdsByStatus(IngestionStatus.RUNNING);
    int recovered = 0;
    for (UUID id : dangling) {
      IngestionRun run = require(id);
      if (run.status() != IngestionStatus.RUNNING) continue;
      failures.save(
          IngestionFailure.record(
              run.id(),
              run.sourceSystem(),
              "RUN_INTERRUPTED",
              "interrupted by application restart",
              null,
              now));
      complete(run.id(), null, now);
      recovered++;
    }
    return recovered;
  }

  private IngestionRun require(UUID ingestionRunId) {
    return runs.findByIdForUpdate(ingestionRunId)
        .orElseThrow(() -> new IllegalArgumentException("Unknown ingestion run " + ingestionRunId));
  }
}
