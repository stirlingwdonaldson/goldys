package com.goldys.platform.semantic;

import java.util.List;

public interface RecipeMetricsQuery {

  List<RecipeSummary> recipes();

  List<RecipeCosting> costing();
}
