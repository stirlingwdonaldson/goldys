package com.goldys.platform.connectors.ctb;

import java.math.BigDecimal;
import java.time.LocalDate;

public record CtbRevenue(
    long revenueId,
    LocalDate revenueDate,
    String departmentName,
    BigDecimal kitchenRevenueTotal,
    BigDecimal totalSales,
    BigDecimal gstTotal,
    String outletName) {}
