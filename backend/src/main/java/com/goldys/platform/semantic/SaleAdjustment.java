package com.goldys.platform.semantic;

import java.math.BigDecimal;

public record SaleAdjustment(
    BigDecimal finalExTax,
    BigDecimal grossIncTax,
    BigDecimal grossExTax,
    BigDecimal amountIncTax,
    BigDecimal amountExTax,
    String type,
    String reason,
    String level,
    String promotion) {}
