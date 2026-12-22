package com.goldys.platform.canonical;

import com.goldys.platform.semantic.StaffShiftBreak;
import com.goldys.platform.semantic.StaffShiftStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record StaffShiftInput(
    String sourceSystem,
    String sourceRecordRef,
    UUID rawRecordId,
    StaffShiftStatus status,
    boolean onLeave,
    String staffRef,
    String staffName,
    String department,
    LocalDate shiftDate,
    Instant shiftStart,
    Instant shiftEnd,
    BigDecimal hours,
    BigDecimal paidBreakMinutes,
    BigDecimal unpaidBreakMinutes,
    List<StaffShiftBreak> breaks,
    String rosterRef) {}
