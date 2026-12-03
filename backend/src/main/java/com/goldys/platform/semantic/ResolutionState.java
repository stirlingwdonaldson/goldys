package com.goldys.platform.semantic;

import java.time.Instant;
import java.time.LocalDate;

public record ResolutionState(
    LocalDate date, String resolutionType, String authoritativeSource, Instant resolvedAt) {}
