package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;

public record PendingLabour(
    LocalDate date, String department, int shifts, BigDecimal hours, int openShifts) {}
