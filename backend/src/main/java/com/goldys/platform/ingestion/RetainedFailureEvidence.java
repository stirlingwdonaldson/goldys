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
    String scope) {
  public record Page(List<RetainedFailureEvidence> items, boolean hasMore) {
    public Page {
      items = List.copyOf(items);
    }
  }
}
