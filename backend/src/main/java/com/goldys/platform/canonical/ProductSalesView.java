package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record ProductSalesView(
    String sourceSystem,
    LocalDate tradingDate,
    String productNameKey,
    BigDecimal quantitySold,
    BigDecimal amount,
    Instant recordedAt) {}
