package com.goldys.platform.ingestion;

import java.time.Instant;
import java.util.Objects;

public record FailureDetail(String type, String message, Instant at, String stackTrace) {
  public FailureDetail {
    Objects.requireNonNull(type, "type");
    Objects.requireNonNull(at, "at");
  }
}
