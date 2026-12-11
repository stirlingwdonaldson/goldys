package com.goldys.platform.ingestion;

import java.time.Instant;
import java.util.Objects;

public record FailureDetail(
    String type, String message, Instant at, String stackTrace, String failureClass) {
  public FailureDetail {
    Objects.requireNonNull(type, "type");
    Objects.requireNonNull(at, "at");
  }

  public FailureDetail(String type, String message, Instant at, String stackTrace) {
    this(type, message, at, stackTrace, null);
  }

  static FailureDetail of(IngestionFailure failure, String connectorName, String stackTrace) {
    return new FailureDetail(
        failure.failureType(),
        failure.detail(),
        failure.occurredAt(),
        stackTrace,
        FailureTaxonomy.classify(failure.failureType(), connectorName, failure.note()).name());
  }
}
