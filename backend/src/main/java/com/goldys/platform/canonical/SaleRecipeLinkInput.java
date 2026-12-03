package com.goldys.platform.canonical;

import java.util.UUID;

public record SaleRecipeLinkInput(
    String sourceSystem,
    int saleItemRecipeId,
    String saleItemStockCode,
    String saleItemStockDescription,
    int recipeId,
    String recipeName,
    String recipeFolderName,
    Boolean isRecipeActive,
    Integer lightspeedProductId,
    UUID rawRecordId) {}
