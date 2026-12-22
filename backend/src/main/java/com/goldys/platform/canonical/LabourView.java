package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;

public record LabourView(
    String sourceSystem,
    String department,
    LocalDate labourDate,
    BigDecimal scheduledHours,
    BigDecimal actualHours,
    BigDecimal scheduledCost,
    BigDecimal actualCost,
    LabourMeasure measure,
    boolean awaitingApproval) {
  public LabourView(
      String sourceSystem,
      String department,
      LocalDate labourDate,
      BigDecimal scheduledHours,
      BigDecimal actualHours,
      BigDecimal scheduledCost,
      BigDecimal actualCost) {
    this(
        sourceSystem,
        department,
        labourDate,
        scheduledHours,
        actualHours,
        scheduledCost,
        actualCost,
        LabourMeasure.COMBINED,
        false);
  }
}
