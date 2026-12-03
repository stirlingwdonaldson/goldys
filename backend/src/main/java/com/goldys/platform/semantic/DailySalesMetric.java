package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;

public record DailySalesMetric(
    LocalDate tradingDate,
    BigDecimal grossSales,
    BigDecimal netSales,
    BigDecimal gst,
    String authoritativeSource,
    boolean hasConflict) {}
