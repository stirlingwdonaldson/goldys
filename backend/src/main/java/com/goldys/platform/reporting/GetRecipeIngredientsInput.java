package com.goldys.platform.reporting;

public record GetRecipeIngredientsInput(int recipeId, int limit) implements ToolInput {
  public GetRecipeIngredientsInput {
    if (recipeId <= 0) {
      throw new IllegalArgumentException("recipeId must be positive");
    }
    if (limit < 0) {
      throw new IllegalArgumentException("limit must be non-negative");
    }
  }

  public GetRecipeIngredientsInput(int recipeId) {
    this(recipeId, 0);
  }
}
