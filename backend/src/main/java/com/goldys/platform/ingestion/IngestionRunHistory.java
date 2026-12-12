package com.goldys.platform.ingestion;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record IngestionRunHistory(
    Instant from,
    Instant to,
    int days,
    long totalRuns,
    List<ConnectorSummary> connectors,
    List<DatasetSummary> datasets,
    List<FailureCause> failureCauses,
    List<FailureCause> noteCauses,
    List<DayOutcome> daily,
    List<Run> recentRuns,
    List<FailureEvent> recentFailures,
    boolean recentRunsTruncated,
    boolean recentFailuresTruncated,
    SourceDaily sourceDaily) {

  public record SourceDaily(String zone, String firstDate, String lastDate, List<SourceDay> days) {}

  public record SourceDay(
      String source,
      String date,
      long success,
      long partial,
      long failed,
      long noNewData,
      long running) {}

  public record ConnectorSummary(
      String source,
      String connectorName,
      long total,
      long success,
      long partial,
      long failed,
      long noNewData,
      long running,
      long withNotes,
      Instant lastRunAt,
      Instant lastFailureAt,
      Double meanDurationSeconds,
      Double meanFailureDurationSeconds) {}

  public record DatasetSummary(
      String source,
      String connectorName,
      String dataset,
      long observedRuns,
      long records,
      Instant lastDeliveredAt,
      long failedRuns,
      long failureCount,
      Instant lastFailureAt,
      List<String> failureTypes) {}

  public record FailureCause(
      String source,
      String connectorName,
      String failureType,
      long count,
      Instant firstAt,
      Instant lastAt,
      String example,
      List<String> datasets,
      String failureClass) {}

  public record DayOutcome(
      String date, long success, long partial, long failed, long noNewData, long running) {}

  public record Run(
      UUID runId,
      String source,
      String connectorName,
      String status,
      Instant startedAt,
      Instant completedAt,
      Double durationSeconds,
      long fetchedCount,
      long persistedCount,
      String failureSummary,
      List<RunDataset> datasets,
      List<RunFailure> failures,
      List<RunFailure> notes,
      UUID closedByRunId,
      String closureBasis) {}

  public record RunDataset(
      String dataset, long records, Instant firstFetchedAt, Instant lastFetchedAt) {}

  public record RunFailure(String type, String message, Instant at, String failureClass) {}

  public record FailureEvent(
      UUID runId,
      String source,
      String connectorName,
      String runStatus,
      String failureType,
      String message,
      Instant at,
      List<String> datasets,
      String failureClass,
      UUID closedByRunId) {}
}
