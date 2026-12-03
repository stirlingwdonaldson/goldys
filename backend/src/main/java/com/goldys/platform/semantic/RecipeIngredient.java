package com.goldys.platform.semantic;

import java.math.BigDecimal;

public record RecipeIngredient(
    int parentRecipeId,
    Integer lineRecipeId,
    String lineRecipeName,
    Boolean isSubRecipe,
    int recipeDetailId,
    Integer stockId,
    String stockCode,
    String stockDescription,
    BigDecimal portionWeight,
    String unitOfMeasurement,
    BigDecimal costPerQty,
    BigDecimal costPerUnit,
    String supplierName,
    String stockUomShortname,
    BigDecimal stockUsable,
    BigDecimal stockWastage,
    Boolean isBrokenLink) {}
