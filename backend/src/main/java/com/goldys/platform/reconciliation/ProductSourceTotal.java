package com.goldys.platform.reconciliation;

import java.math.BigDecimal;
import java.time.Instant;

public record ProductSourceTotal(
    String sourceSystem, BigDecimal quantitySold, BigDecimal amount, Instant recordedAt) {}
