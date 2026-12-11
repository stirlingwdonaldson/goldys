package com.goldys.platform.ingestion;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
class IngestionRunService {
  private final ScheduledAdmissionAccounting accounting;
  private final IngestionRunRepository runs;
  private final IngestionFailureRepository failures;
  private final IngestionStageRepository stages;
  private final RawRecordRepository rawRecords;
  private final IncidentClosure closure;

  IngestionRunService(
      IngestionRunRepository runs,
      IngestionFailureRepository failures,
      IngestionStageRepository stages,
      RawRecordRepository rawRecords,
      ScheduledAdmissionAccounting accounting,
      IncidentClosure closure) {
    this.accounting = accounting;
    this.closure = closure;
    this.runs = runs;
    this.failures = failures;
    this.stages = stages;
    this.rawRecords = rawRecords;
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  UUID start(String sourceSystem, String connectorName, String inputWatermark, Instant startedAt) {
    return runs.save(IngestionRun.start(sourceSystem, connectorName, inputWatermark, startedAt))
        .id();
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  UUID startScheduled(
      String sourceSystem,
      String connectorName,
      String inputWatermark,
      Instant startedAt,
      ScheduledAdmissionAccounting.Schedule schedule,
      ScheduledAdmissionAccounting.Trigger trigger) {
    UUID id =
        runs.saveAndFlush(
                IngestionRun.start(sourceSystem, connectorName, inputWatermark, startedAt))
            .id();
    accounting.admitted(schedule, trigger, id, false);
    return id;
  }

  @Transactional
  void recordFetched(UUID ingestionRunId) {
    IngestionRun run = require(ingestionRunId);
    run.recordFetched();
    runs.save(run);
  }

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
            ingestionRunId,
            run.sourceSystem(),
            IngestionDiagnostics.type(failureType),
            IngestionDiagnostics.detail(failureType),
            null,
            occurredAt));
  }

  @Transactional
  void recordException(UUID runId, String type, Throwable failure, Instant at) {
    IngestionRun run = require(runId);
    IngestionFailure recorded =
        IngestionFailure.record(
                runId,
                run.sourceSystem(),
                IngestionDiagnostics.type(type),
                IngestionDiagnostics.detail(type)
                    + (failure instanceof ConnectorFetchException scoped
                            && !scoped.failureScopes().isEmpty()
                        ? "; failed scopes " + scoped.failureScopes()
                        : "")
                    + (failure instanceof ConnectorFetchException fetch
                            && !fetch.retainedRawIds().isEmpty()
                        ? "; retained raw records " + fetch.retainedRawIds()
                        : "")
                    + (failure == null ? "" : "; " + IngestionDiagnostics.cause(failure)),
                IngestionDiagnostics.frames(failure),
                at)
            .withScopes(
                failure instanceof ConnectorFetchException fetch
                    ? fetch.failureScopes()
                    : java.util.List.of());
    failures.save(recorded.withNote(onlyHolds(type, failure)));
  }

  private static boolean onlyHolds(String type, Throwable failure) {
    if (!(failure instanceof ConnectorFetchException fetch) || fetch.failureScopes().isEmpty())
      return IngestionFailure.isNoteType(type);
    return fetch.failureScopes().stream()
        .allMatch(scope -> IngestionFailure.isNoteType(scope.failureType()));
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

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  void recordFailedStage(
      UUID rawId, IngestionStageKind stage, Instant at, boolean completePush, Throwable failure) {
    RawRecord record =
        rawRecords
            .findById(rawId)
            .orElseThrow(() -> new IllegalArgumentException("Unknown raw record " + rawId));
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
    return classifiedProcessingDetail(prefix, failure) + "; " + IngestionDiagnostics.cause(failure);
  }

  private static String classifiedProcessingDetail(String prefix, Throwable failure) {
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

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  void recordQualification(UUID runId, String type, String detail, Instant at) {
    IngestionRun run = require(runId);
    failures.save(
        IngestionFailure.record(runId, run.sourceSystem(), type, detail, null, at).asNote());
  }

  @Transactional
  IngestionStatus complete(UUID ingestionRunId, String outputWatermark, Instant completedAt) {
    IngestionRun run = require(ingestionRunId);
    if (run.status() != IngestionStatus.RUNNING) {
      return run.status();
    }
    long failureCount = failures.countByIngestionRunIdAndNoteFalse(ingestionRunId);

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
    runs.saveAndFlush(run);
    if (status == IngestionStatus.SUCCESS) closure.closeProvenBy(ingestionRunId);
    return status;
  }

  @Transactional
  IngestionStatus completePoll(UUID id, Instant at) {
    IngestionRun run = require(id);
    if (run.status() != IngestionStatus.RUNNING) return run.status();
    long failuresCount = failures.countByIngestionRunIdAndNoteFalse(id);
    IngestionStatus status =
        failuresCount > 0
            ? (run.fetchedCount() > 0 ? IngestionStatus.PARTIAL : IngestionStatus.FAILED)
            : (run.processedCount() > 0 ? IngestionStatus.SUCCESS : IngestionStatus.NO_NEW_DATA);
    run.complete(
        status, null, failuresCount == 0 ? null : failuresCount + " failure(s) recorded", at);
    runs.save(run);
    return status;
  }

  @Transactional
  void timeOut(UUID runId, Instant now) {
    IngestionRun run = require(runId);
    if (run.status() != IngestionStatus.RUNNING) return;
    failures.save(
        IngestionFailure.record(
            runId,
            run.sourceSystem(),
            "RUN_TIMED_OUT",
            "Run exceeded " + IngestionService.MAX_RUN_DURATION + " and was closed",
            null,
            now));
    complete(runId, null, now);
  }

  @Transactional
  int timeOutStuckRuns(Instant now) {
    int closed = 0;
    for (UUID id :
        runs.findIdsByStatusStartedBefore(
            IngestionStatus.RUNNING, now.minus(IngestionService.MAX_RUN_DURATION))) {
      timeOut(id, now);
      closed++;
    }
    return closed;
  }

  @Transactional
  int recoverDanglingRuns(Instant now) {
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
