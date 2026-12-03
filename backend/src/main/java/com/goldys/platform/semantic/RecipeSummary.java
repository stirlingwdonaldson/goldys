package com.goldys.platform.semantic;

import java.math.BigDecimal;

public record RecipeSummary(
    int recipeId,
    String name,
    String folder,
    BigDecimal costPerPortion,
    BigDecimal costPerPortionInclLabour,
    BigDecimal totalCost,
    String portionSize,
    BigDecimal portionSizeValue,
    BigDecimal menuPrice,
    BigDecimal actualCost) {}
