package com.goldys.platform.connectors.lightspeed;

import java.math.BigDecimal;

public record LightspeedProduct(
    int productId,
    String productName,
    String category,
    BigDecimal sellPriceIncTax,
    boolean isModifier,
    String reportingGroup) {}
