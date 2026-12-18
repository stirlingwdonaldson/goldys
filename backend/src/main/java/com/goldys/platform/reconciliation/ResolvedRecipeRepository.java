package com.goldys.platform.reconciliation;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface ResolvedRecipeRepository extends JpaRepository<ResolvedRecipe, Integer> {
  @Query(
      """
      select new com.goldys.platform.reconciliation.ResolvedRecipe(
        r.recipeId, r.recipeName, r.recipeFolderName, r.costPerPortion,
        r.costPerPortionInclLabour, r.totalCost, r.portionSize, r.portionSizeValue,
        r.menuPrice, r.actualCost, r.menuState, r.priceSource, r.lastSoldPrice,
        r.lastSoldCost, r.lastSoldDate, r.resolutionType, r.authoritativeSource,
        r.resolvedAt, r.costEvidence)
      from ResolvedRecipe r order by r.recipeName
      """)
  List<ResolvedRecipe> findAllWithoutPriceEvidenceOrderByRecipeName();
}
