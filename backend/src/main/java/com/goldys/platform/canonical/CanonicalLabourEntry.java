package com.goldys.platform.canonical;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "canonical_labour_entry")
class CanonicalLabourEntry extends BitemporalEntity {
  @Column(name = "staff_ref", updatable = false)
  private String staffRef;

  @Column(name = "department", nullable = false, updatable = false)
  private String department;

  @Column(name = "labour_date", nullable = false, updatable = false)
  private LocalDate labourDate;

  @Column(name = "scheduled_hours", updatable = false, precision = 10, scale = 4)
  private BigDecimal scheduledHours;

  @Column(name = "actual_hours", updatable = false, precision = 10, scale = 4)
  private BigDecimal actualHours;

  @Column(name = "scheduled_cost", updatable = false, precision = 14, scale = 4)
  private BigDecimal scheduledCost;

  @Column(name = "actual_cost", updatable = false, precision = 14, scale = 4)
  private BigDecimal actualCost;

  @Column(name = "shift_start", updatable = false)
  private Instant shiftStart;

  @Column(name = "shift_end", updatable = false)
  private Instant shiftEnd;

  @jakarta.persistence.Enumerated(jakarta.persistence.EnumType.STRING)
  @Column(name = "measure", nullable = false, updatable = false)
  private LabourMeasure measure = LabourMeasure.COMBINED;

  void measure(LabourMeasure value) {
    this.measure = Objects.requireNonNull(value);
  }

  LabourMeasure measure() {
    return measure;
  }

  @Column(name = "source_updated_at", updatable = false)
  private Instant sourceUpdatedAt;

  @Column(name = "native_team_id", updatable = false)
  private String nativeTeamId;

  @Column(name = "team_updated_at", updatable = false)
  private Instant teamUpdatedAt;

  @Column(name = "awaiting_approval", nullable = false, updatable = false)
  private boolean awaitingApproval;

  void sourceEvidence(LabourInput input) {
    sourceUpdatedAt = input.sourceUpdatedAt();
    nativeTeamId = input.nativeTeamId();
    teamUpdatedAt = input.teamUpdatedAt();
    awaitingApproval = input.awaitingApproval();
  }

  boolean awaitingApproval() {
    return awaitingApproval;
  }

  Instant sourceUpdatedAt() {
    return sourceUpdatedAt;
  }

  String nativeTeamId() {
    return nativeTeamId;
  }

  Instant teamUpdatedAt() {
    return teamUpdatedAt;
  }

  protected CanonicalLabourEntry() {}

  private CanonicalLabourEntry(
      UUID logicalEntityId,
      String sourceSystem,
      String sourceRecordRef,
      UUID rawRecordId,
      Instant validFrom,
      Instant recordedAt,
      String staffRef,
      String department,
      LocalDate labourDate,
      BigDecimal scheduledHours,
      BigDecimal actualHours,
      BigDecimal scheduledCost,
      BigDecimal actualCost,
      Instant shiftStart,
      Instant shiftEnd) {
    super(logicalEntityId, sourceSystem, sourceRecordRef, rawRecordId, validFrom, recordedAt);
    this.staffRef = staffRef;
    this.department = department;
    this.labourDate = labourDate;
    this.scheduledHours = scheduledHours;
    this.actualHours = actualHours;
    this.scheduledCost = scheduledCost;
    this.actualCost = actualCost;
    this.shiftStart = shiftStart;
    this.shiftEnd = shiftEnd;
  }

  static CanonicalLabourEntry create(
      UUID logicalEntityId,
      String sourceSystem,
      String sourceRecordRef,
      UUID rawRecordId,
      Instant validFrom,
      Instant recordedAt,
      String staffRef,
      String department,
      LocalDate labourDate,
      BigDecimal scheduledHours,
      BigDecimal actualHours,
      BigDecimal scheduledCost,
      BigDecimal actualCost,
      Instant shiftStart,
      Instant shiftEnd) {
    return new CanonicalLabourEntry(
        logicalEntityId,
        sourceSystem,
        sourceRecordRef,
        rawRecordId,
        validFrom,
        recordedAt,
        staffRef,
        department,
        labourDate,
        scheduledHours,
        actualHours,
        scheduledCost,
        actualCost,
        shiftStart,
        shiftEnd);
  }

  boolean sameFact(LabourInput input) {
    return sameObservation(input) && Objects.equals(department, input.department());
  }

  boolean sameObservation(LabourInput input) {
    return sameObservationExceptCost(input)
        && awaitingApproval == input.awaitingApproval()
        && sameAmount(scheduledCost, input.scheduledCost())
        && sameAmount(actualCost, input.actualCost());
  }

  boolean sameObservationExceptCost(LabourInput input) {
    return Objects.equals(nativeTeamId, input.nativeTeamId())
        && measure == input.measure()
        && Objects.equals(staffRef, input.staffRef())
        && Objects.equals(labourDate, input.labourDate())
        && sameAmount(scheduledHours, input.scheduledHours())
        && sameAmount(actualHours, input.actualHours())
        && Objects.equals(shiftStart, input.shiftStart())
        && Objects.equals(shiftEnd, input.shiftEnd());
  }

  private static boolean sameAmount(BigDecimal a, BigDecimal b) {
    if (a == null || b == null) {
      return a == b;
    }
    return a.compareTo(b) == 0;
  }

  String staffRef() {
    return staffRef;
  }

  String department() {
    return department;
  }

  LocalDate labourDate() {
    return labourDate;
  }

  BigDecimal scheduledHours() {
    return scheduledHours;
  }

  BigDecimal actualHours() {
    return actualHours;
  }

  BigDecimal scheduledCost() {
    return scheduledCost;
  }

  BigDecimal actualCost() {
    return actualCost;
  }

  Instant shiftStart() {
    return shiftStart;
  }

  Instant shiftEnd() {
    return shiftEnd;
  }
}
