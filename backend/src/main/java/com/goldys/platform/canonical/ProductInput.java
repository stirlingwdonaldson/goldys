package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.util.UUID;

public record ProductInput(
    String sourceSystem,
    int productId,
    String productName,
    String category,
    BigDecimal sellPriceIncTax,
    boolean isModifier,
    String reportingGroup,
    UUID rawRecordId) {}
