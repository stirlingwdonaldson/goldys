package com.goldys.platform.semantic.catalog;

import com.goldys.platform.semantic.MissingDataStatus;
import java.math.BigDecimal;
import java.time.LocalDate;

public record MetricPoint(LocalDate bucketStart, BigDecimal value, MissingDataStatus status) {

  public MetricPoint(LocalDate bucketStart, BigDecimal value) {
    this(bucketStart, value, statusFor(value));
  }

  private static MissingDataStatus statusFor(BigDecimal value) {
    if (value == null) {
      return MissingDataStatus.UNKNOWN;
    }
    return value.signum() == 0 ? MissingDataStatus.ZERO : null;
  }
}
