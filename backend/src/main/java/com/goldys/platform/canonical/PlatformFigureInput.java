package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record PlatformFigureInput(
    String sourceSystem,
    String report,
    String metric,
    String scope,
    String periodKind,
    LocalDate periodStart,
    LocalDate periodEnd,
    BigDecimal value,
    String unit,
    String taxBasis,
    Instant capturedAt,
    UUID rawRecordId) {

  String sourceRecordRef() {
    return String.join(
        "|", report, metric, scope, periodKind, periodStart.toString(), periodEnd.toString());
  }
}
