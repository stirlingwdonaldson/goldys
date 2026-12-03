package com.goldys.platform.canonical;

public record SaleRecipeLinkView(
    int recipeId,
    String recipeName,
    String recipeFolderName,
    String saleItemStockDescription,
    Boolean isRecipeActive,
    int saleItemRecipeId,
    Integer lightspeedProductId) {}
