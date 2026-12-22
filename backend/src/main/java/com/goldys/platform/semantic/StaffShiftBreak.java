package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.Instant;

public record StaffShiftBreak(Instant start, Instant end, BigDecimal minutes, boolean paid) {}
