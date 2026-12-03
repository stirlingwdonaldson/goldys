package com.goldys.platform.semantic;

import java.time.LocalDate;

public record CoversMetric(
    LocalDate date, long covers, String authoritativeSource, boolean hasConflict) {}
