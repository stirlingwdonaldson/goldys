package com.goldys.platform.reconciliation;

import java.math.BigDecimal;
import java.time.Instant;

public record SourceTotal(
    String sourceSystem,
    BigDecimal totalSales,
    BigDecimal gstTotal,
    BigDecimal netTotal,
    Instant recordedAt) {}
