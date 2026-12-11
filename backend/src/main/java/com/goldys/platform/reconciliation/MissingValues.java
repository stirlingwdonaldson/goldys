package com.goldys.platform.reconciliation;

import java.math.BigDecimal;

final class MissingValues {
  private MissingValues() {}

  static BigDecimal require(BigDecimal value, String field) {
    if (value == null)
      throw new IllegalStateException(
          "Canonical " + field + " is missing; the projection is held instead of reporting zero");
    return value;
  }
}
