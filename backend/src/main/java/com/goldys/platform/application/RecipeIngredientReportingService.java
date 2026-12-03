package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.RecipeIngredient;
import com.goldys.platform.semantic.RecipeIngredientMetricsQuery;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class RecipeIngredientReportingService {
  private static final ResourceKey RESOURCE = new ResourceKey("recipes.ingredients");

  private final RecipeIngredientMetricsQuery metrics;
  private final PermissionService permissions;

  public RecipeIngredientReportingService(
      RecipeIngredientMetricsQuery metrics, PermissionService permissions) {
    this.metrics = metrics;
    this.permissions = permissions;
  }

  public List<RecipeIngredient> ingredients(UserRole role, int recipeId) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return metrics.ingredientsFor(recipeId);
  }
}
