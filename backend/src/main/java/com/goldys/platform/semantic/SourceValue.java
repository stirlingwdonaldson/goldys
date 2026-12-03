package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.Instant;

public record SourceValue(String sourceSystem, BigDecimal value, Instant recordedAt) {}
