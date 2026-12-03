package com.goldys.platform.ingestion;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record RetainedFailureEvidence(
    UUID runId,
    String source,
    String connectorName,
    String status,
    Instant startedAt,
    Instant completedAt,
    String failureType,
    Instant failureAt,
    long failureCount,
    String scope,
    List<com.goldys.platform.ingestion.port.ConnectorFailureScope> failureScopes,
    long failureScopeCount) {
  public record Page(List<RetainedFailureEvidence> items, boolean hasMore) {
    public Page {
      items = List.copyOf(items);
    }
  }
}
