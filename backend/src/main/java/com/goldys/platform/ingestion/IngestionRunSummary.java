package com.goldys.platform.ingestion;

import java.time.Instant;

public record IngestionRunSummary(
    String sourceSystem,
    String connectorName,
    String status,
    Instant startedAt,
    String failureSummary,
    FailureDetail failure,
    HealthEvidence evidence) {
  public IngestionRunSummary(
      String sourceSystem,
      String connectorName,
      String status,
      Instant startedAt,
      String failureSummary,
      FailureDetail failure) {
    this(sourceSystem, connectorName, status, startedAt, failureSummary, failure, null);
  }

  public record HealthEvidence(
      java.util.UUID runId,
      String recordedStatus,
      java.util.List<FailureDetail> qualifications,
      long unresolvedRuns,
      java.util.UUID oldestUnresolvedRunId,
      Instant oldestFailureAt,
      java.util.List<HeldDelivery> heldDeliveries) {}

  public record HeldDelivery(java.util.UUID runId, FailureDetail reason) {}
}
