package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ProductSalesMetric(
    LocalDate tradingDate,
    String productName,
    BigDecimal quantitySold,
    BigDecimal amount,
    String authoritativeSource,
    boolean hasConflict) {}
