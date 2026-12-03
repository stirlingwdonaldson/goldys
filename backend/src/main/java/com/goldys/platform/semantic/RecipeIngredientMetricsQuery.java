package com.goldys.platform.semantic;

import java.util.List;

public interface RecipeIngredientMetricsQuery {

  List<RecipeIngredient> ingredientsFor(int recipeId);
}
