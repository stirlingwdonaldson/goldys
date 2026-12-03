package com.goldys.platform.canonical;

import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class CanonicalRecipeIngredientQuery {
  @org.springframework.beans.factory.annotation.Autowired
  private com.goldys.platform.ingestion.RawLedgerQuery raw;

  public java.util.Map<String, com.goldys.platform.semantic.RecipeEvidence> evidence() {
    java.util.Map<String, com.goldys.platform.semantic.RecipeEvidence> out =
        new java.util.HashMap<>();
    var evidence =
        new java.util.HashMap<java.util.UUID, com.goldys.platform.semantic.RecipeEvidence>();
    for (var row : repository.findAllCurrent())
      out.put(
          row.parentRecipeId() + ":" + row.recipeDetailId() + ":" + row.stockId(),
          evidence.computeIfAbsent(
              row.rawRecordId(), id -> raw.recipeEvidence(id, "legacy:ctb-recipe-ingredients")));
    return out;
  }

  private final CanonicalRecipeIngredientRepository repository;

  public CanonicalRecipeIngredientQuery(CanonicalRecipeIngredientRepository repository) {
    this.repository = repository;
  }

  public List<RecipeIngredientView> currentIngredients() {
    return repository.findAllCurrent().stream().map(this::toView).toList();
  }

  private RecipeIngredientView toView(CanonicalRecipeIngredient i) {
    return new RecipeIngredientView(
        i.parentRecipeId(),
        i.lineRecipeId(),
        i.lineRecipeName(),
        i.isSubRecipe(),
        i.recipeDetailId(),
        i.stockId(),
        i.stockCode(),
        i.stockDescription(),
        i.portionWeight(),
        i.unitOfMeasurement(),
        i.costPerQty(),
        i.costPerUnit(),
        i.supplierName(),
        i.stockUomShortname(),
        i.stockUsable(),
        i.stockWastage(),
        i.isBrokenLink());
  }
}
