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
    boolean hasConflict) {}
