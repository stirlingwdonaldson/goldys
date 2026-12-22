package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record StaffShift(
    String id,
    LocalDate date,
    StaffShiftStatus status,
    boolean onLeave,
    String staffRef,
    String staffName,
    String department,
    Instant start,
    Instant end,
    BigDecimal hours,
    BigDecimal paidBreakMinutes,
    BigDecimal unpaidBreakMinutes,
    List<StaffShiftBreak> breaks,
    Instant rosteredStart,
    Instant rosteredEnd,
    BigDecimal rosteredHours) {}
