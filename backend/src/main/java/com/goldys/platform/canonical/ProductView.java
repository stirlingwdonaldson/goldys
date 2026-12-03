package com.goldys.platform.canonical;

import java.math.BigDecimal;

public record ProductView(
    int productId,
    String productName,
    String category,
    BigDecimal sellPriceIncTax,
    boolean isModifier,
    String reportingGroup) {}
