package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record PlatformFigureComparison(
    String source,
    String report,
    String metric,
    String scope,
    String periodKind,
    LocalDate periodStart,
    LocalDate periodEnd,
    String unit,
    String taxBasis,
    BigDecimal platformValue,
    String ourMetric,
    BigDecimal ourValue,
    BigDecimal difference,
    BigDecimal resolvedMinusOurs,
    Status status,
    Instant capturedAt) {

  public enum Status {
    AGREES,
    DISAGREES,
    OURS_MISSING,
    PLATFORM_ONLY,
    DIFFERENCE,
    NOT_COMPARED
  }
}
