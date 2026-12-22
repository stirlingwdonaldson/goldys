package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record LabourInput(
    String sourceSystem,
    String sourceRecordRef,
    String staffRef,
    String department,
    LocalDate labourDate,
    BigDecimal scheduledHours,
    BigDecimal actualHours,
    BigDecimal scheduledCost,
    BigDecimal actualCost,
    Instant shiftStart,
    Instant shiftEnd,
    UUID rawRecordId,
    LabourMeasure measure,
    Instant sourceUpdatedAt,
    String nativeTeamId,
    Instant teamUpdatedAt,
    boolean awaitingApproval) {
  public LabourInput(
      String sourceSystem,
      String sourceRecordRef,
      String staffRef,
      String department,
      LocalDate labourDate,
      BigDecimal scheduledHours,
      BigDecimal actualHours,
      BigDecimal scheduledCost,
      BigDecimal actualCost,
      Instant shiftStart,
      Instant shiftEnd,
      UUID rawRecordId,
      LabourMeasure measure) {
    this(
        sourceSystem,
        sourceRecordRef,
        staffRef,
        department,
        labourDate,
        scheduledHours,
        actualHours,
        scheduledCost,
        actualCost,
        shiftStart,
        shiftEnd,
        rawRecordId,
        measure,
        null,
        null,
        null,
        false);
  }

  public LabourInput(
      String sourceSystem,
      String sourceRecordRef,
      String staffRef,
      String department,
      LocalDate labourDate,
      BigDecimal scheduledHours,
      BigDecimal actualHours,
      BigDecimal scheduledCost,
      BigDecimal actualCost,
      Instant shiftStart,
      Instant shiftEnd,
      UUID rawRecordId) {
    this(
        sourceSystem,
        sourceRecordRef,
        staffRef,
        department,
        labourDate,
        scheduledHours,
        actualHours,
        scheduledCost,
        actualCost,
        shiftStart,
        shiftEnd,
        rawRecordId,
        LabourMeasure.COMBINED);
  }
}
