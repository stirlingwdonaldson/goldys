package com.goldys.platform.canonical;

import java.math.BigDecimal;

public record RecipeIngredientView(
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
