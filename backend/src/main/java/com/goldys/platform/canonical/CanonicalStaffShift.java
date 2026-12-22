package com.goldys.platform.canonical;

import com.goldys.platform.semantic.StaffShiftBreak;
import com.goldys.platform.semantic.StaffShiftStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "canonical_staff_shift")
class CanonicalStaffShift extends BitemporalEntity {
  @Enumerated(EnumType.STRING)
  @Column(name = "status", nullable = false, updatable = false)
  private StaffShiftStatus status;

  @Column(name = "on_leave", nullable = false, updatable = false)
  private boolean onLeave;

  @Column(name = "staff_ref", updatable = false)
  private String staffRef;

  @Column(name = "staff_name", updatable = false)
  private String staffName;

  @Column(name = "department", updatable = false)
  private String department;

  @Column(name = "shift_date", nullable = false, updatable = false)
  private LocalDate shiftDate;

  @Column(name = "shift_start", updatable = false)
  private Instant shiftStart;

  @Column(name = "shift_end", updatable = false)
  private Instant shiftEnd;

  @Column(name = "hours", updatable = false, precision = 10, scale = 4)
  private BigDecimal hours;

  @Column(name = "paid_break_minutes", updatable = false, precision = 10, scale = 2)
  private BigDecimal paidBreakMinutes;

  @Column(name = "unpaid_break_minutes", updatable = false, precision = 10, scale = 2)
  private BigDecimal unpaidBreakMinutes;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "breaks", nullable = false, columnDefinition = "jsonb", updatable = false)
  private List<StaffShiftBreak> breaks;

  @Column(name = "roster_ref", updatable = false)
  private String rosterRef;

  protected CanonicalStaffShift() {}

  CanonicalStaffShift(UUID logicalEntityId, StaffShiftInput input, Instant recordedAt) {
    super(
        logicalEntityId,
        input.sourceSystem(),
        input.sourceRecordRef(),
        input.rawRecordId(),
        recordedAt,
        recordedAt);
    this.status = input.status();
    this.onLeave = input.onLeave();
    this.staffRef = input.staffRef();
    this.staffName = input.staffName();
    this.department = input.department();
    this.shiftDate = input.shiftDate();
    this.shiftStart = input.shiftStart();
    this.shiftEnd = input.shiftEnd();
    this.hours = input.hours();
    this.paidBreakMinutes = input.paidBreakMinutes();
    this.unpaidBreakMinutes = input.unpaidBreakMinutes();
    this.breaks = List.copyOf(input.breaks());
    this.rosterRef = input.rosterRef();
  }

  boolean sameFact(StaffShiftInput input) {
    return status == input.status()
        && onLeave == input.onLeave()
        && Objects.equals(staffRef, input.staffRef())
        && Objects.equals(staffName, input.staffName())
        && Objects.equals(department, input.department())
        && shiftDate.equals(input.shiftDate())
        && Objects.equals(shiftStart, input.shiftStart())
        && Objects.equals(shiftEnd, input.shiftEnd())
        && sameAmount(hours, input.hours())
        && sameAmount(paidBreakMinutes, input.paidBreakMinutes())
        && sameAmount(unpaidBreakMinutes, input.unpaidBreakMinutes())
        && sameBreaks(input.breaks())
        && Objects.equals(rosterRef, input.rosterRef());
  }

  private boolean sameBreaks(List<StaffShiftBreak> other) {
    if (breaks.size() != other.size()) return false;
    for (int i = 0; i < breaks.size(); i++) {
      StaffShiftBreak a = breaks.get(i), b = other.get(i);
      if (a.paid() != b.paid()
          || !Objects.equals(a.start(), b.start())
          || !Objects.equals(a.end(), b.end())
          || !sameAmount(a.minutes(), b.minutes())) return false;
    }
    return true;
  }

  private static boolean sameAmount(BigDecimal a, BigDecimal b) {
    return a == null || b == null ? a == b : a.compareTo(b) == 0;
  }

  LocalDate shiftDate() {
    return shiftDate;
  }

  StaffShiftStatus status() {
    return status;
  }
}
