package com.goldys.platform.reconciliation;

import java.math.BigDecimal;
import java.time.Instant;

public record SourceMetric(String sourceSystem, BigDecimal metric, Instant recordedAt) {}
