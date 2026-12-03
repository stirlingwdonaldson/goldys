package com.goldys.platform.connectors.lightspeed;

import java.math.BigDecimal;
import java.time.LocalDate;

public record LightspeedInsightsSale(
    LocalDate saleClosedDate,
    BigDecimal netTotal,
    BigDecimal totalIncTax,
    BigDecimal totalTax,
    BigDecimal totalAdjustmentIncTax) {}
