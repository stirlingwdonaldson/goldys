package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;

public record LabourMetric(
    LocalDate date,
    String department,
    BigDecimal scheduledHours,
    BigDecimal actualHours,
    BigDecimal scheduledCost,
    BigDecimal actualCost,
    String authoritativeSource,
    boolean hasConflict,
    int incompleteShifts,
    int incompleteRosters,
    int unapprovedShifts,
    BigDecimal unapprovedHours) {
  public static String unapprovedNotice(int shifts) {
    return "Provisional: "
        + shifts
        + " shift(s) not yet approved in Tanda are included and may change";
  }

  public LabourMetric(
      LocalDate date,
      String department,
      BigDecimal scheduledHours,
      BigDecimal actualHours,
      BigDecimal scheduledCost,
      BigDecimal actualCost,
      String authoritativeSource,
      boolean hasConflict) {
    this(
        date,
        department,
        scheduledHours,
        actualHours,
        scheduledCost,
        actualCost,
        authoritativeSource,
        hasConflict,
        0,
        0,
        0,
        null);
  }
}
