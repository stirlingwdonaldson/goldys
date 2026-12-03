package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.ProductRecorded;
import com.goldys.platform.canonical.RecipeCostRecorded;
import com.goldys.platform.canonical.SaleRecipeLinkRecorded;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Component
public class RecipeProjectionListener {
  private final RecipeProjector projector;

  public RecipeProjectionListener(RecipeProjector projector) {
    this.projector = projector;
  }

  @EventListener
  public void on(RecipeCostRecorded event) {
    projector.recomputeAll();
  }

  @EventListener
  public void on(SaleRecipeLinkRecorded event) {
    projector.recomputeAll();
  }

  @EventListener
  public void on(ProductRecorded event) {
    projector.recomputeAll();
  }
}
