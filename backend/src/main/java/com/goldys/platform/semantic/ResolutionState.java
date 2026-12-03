package com.goldys.platform.semantic;

import java.time.Instant;
import java.time.LocalDate;

public record ResolutionState(
    LocalDate date,
    String resolutionType,
    String authoritativeSource,
    Instant resolvedAt,
    java.math.BigDecimal appliedTolerance) {
  public ResolutionState(LocalDate date, String type, String source, Instant at) {
    this(date, type, source, at, null);
  }
}
