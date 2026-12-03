package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record DailySalesView(
    String sourceSystem,
    LocalDate tradingDate,
    BigDecimal totalSales,
    BigDecimal gstTotal,
    BigDecimal netTotal,
    Instant recordedAt) {}
