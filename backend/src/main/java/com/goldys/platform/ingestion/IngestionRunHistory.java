package com.goldys.platform.ingestion;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Bounded operator view of connector-run history for the Data health screen.
 *
 * <p>Breakdowns are aggregated over the requested window. Recent runs and failures stay detailed
 * but capped so a long window cannot return an unbounded payload.
 */
public record IngestionRunHistory(
    Instant from,
    Instant to,
    int days,
    long totalRuns,
    List<ConnectorSummary> connectors,
    List<DatasetSummary> datasets,
    List<FailureCause> failureCauses,
    List<DayOutcome> daily,
    List<Run> recentRuns,
    List<FailureEvent> recentFailures,
    boolean recentRunsTruncated,
    boolean recentFailuresTruncated) {

  public record ConnectorSummary(
      String source,
      String connectorName,
      long total,
      long success,
      long partial,
      long failed,
      long noNewData,
      long running,
      Instant lastRunAt,
      Instant lastFailureAt,
      Double meanDurationSeconds,
      Double meanFailureDurationSeconds) {}

  /**
   * One observed delivery dataset and any failures attributed to it. {@code dataset} is the raw
   * fetcher identity where observed and the failure scope where only a failure names it (for
   * example {@code ctb-wastage} or {@code ctb-stocktakes}).
   */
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
      List<String> datasets) {}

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
      List<RunFailure> failures) {}

  public record RunDataset(
      String dataset, long records, Instant firstFetchedAt, Instant lastFetchedAt) {}

  public record RunFailure(String type, String message, Instant at) {}

  public record FailureEvent(
      UUID runId,
      String source,
      String connectorName,
      String runStatus,
      String failureType,
      String message,
      Instant at,
      List<String> datasets) {}
}
