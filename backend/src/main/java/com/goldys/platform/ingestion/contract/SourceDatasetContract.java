package com.goldys.platform.ingestion.contract;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;

public record SourceDatasetContract(
    int contractVersion,
    String sourceSystem,
    String dataset,
    String fetcherIdentity,
    String schemaVersion,
    String compatibilityPolicy,
    String recordGrain,
    JsonNode outputSchema,
    List<String> requiredColumns,
    List<String> knownColumns,
    JsonNode metadata) {

  public SourceDatasetContract {
    requiredColumns = requiredColumns == null ? List.of() : List.copyOf(requiredColumns);
    knownColumns = knownColumns == null ? List.of() : List.copyOf(knownColumns);
  }
}
