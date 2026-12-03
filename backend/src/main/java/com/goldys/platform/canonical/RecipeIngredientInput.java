package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.util.UUID;

public record RecipeIngredientInput(
    String sourceSystem,
    int parentRecipeId,
    Integer lineRecipeId,
    String lineRecipeName,
    Boolean isSubRecipe,
    int recipeDetailId,
    Integer stockId,
    String stockCode,
    String stockDescription,
    String ingredientDescription,
    String supplierName,
    String supplierStockCode,
    BigDecimal portionWeight,
    String unitOfMeasurement,
    String stockUomShortname,
    BigDecimal costPerQty,
    BigDecimal costPerUnit,
    BigDecimal stockUsable,
    BigDecimal stockWastage,
    Boolean isBrokenLink,
    UUID rawRecordId) {}
