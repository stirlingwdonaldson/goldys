package com.goldys.platform.reconciliation;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class StartupProjectionSeeder implements ApplicationRunner {
  private static final Logger log = LoggerFactory.getLogger(StartupProjectionSeeder.class);

  private final RecipeSectionProjector recipeSectionProjector;
  private final ReceiptEvidenceProjector receiptEvidenceProjector;

  private final DailySalesProjector projector;
  private final ProductSalesProjector productProjector;
  private final ReservationProjector reservationProjector;
  private final LabourProjector labourProjector;
  private final InventoryProjector inventoryProjector;
  private final PaymentProjector paymentProjector;
  private final DeletedSaleProjector deletedSaleProjector;
  private final SaleItemProjector saleItemProjector;
  private final RecipeProjector recipeProjector;
  private final RecipeIngredientProjector recipeIngredientProjector;
  private final RecipeDefinitionProjector recipeDefinitionProjector;

  public StartupProjectionSeeder(
      DailySalesProjector projector,
      ProductSalesProjector productProjector,
      ReservationProjector reservationProjector,
      LabourProjector labourProjector,
      InventoryProjector inventoryProjector,
      PaymentProjector paymentProjector,
      DeletedSaleProjector deletedSaleProjector,
      SaleItemProjector saleItemProjector,
      RecipeProjector recipeProjector,
      RecipeIngredientProjector recipeIngredientProjector,
      RecipeDefinitionProjector recipeDefinitionProjector,
      RecipeSectionProjector recipeSectionProjector,
      ReceiptEvidenceProjector receiptEvidenceProjector) {
    this.projector = projector;
    this.receiptEvidenceProjector = receiptEvidenceProjector;
    this.recipeSectionProjector = recipeSectionProjector;
    this.productProjector = productProjector;
    this.reservationProjector = reservationProjector;
    this.labourProjector = labourProjector;
    this.inventoryProjector = inventoryProjector;
    this.paymentProjector = paymentProjector;
    this.deletedSaleProjector = deletedSaleProjector;
    this.saleItemProjector = saleItemProjector;
    this.recipeProjector = recipeProjector;
    this.recipeIngredientProjector = recipeIngredientProjector;
    this.recipeDefinitionProjector = recipeDefinitionProjector;
  }

  @Override
  public void run(ApplicationArguments args) {
    receiptEvidenceProjector.recomputeAll();
    projector.recomputeAll();
    productProjector.recomputeAll();
    reservationProjector.recomputeAll();
    labourProjector.recomputeAll();
    inventoryProjector.recomputeAll();
    paymentProjector.recomputeAll();
    deletedSaleProjector.recomputeAll();
    saleItemProjector.recomputeAll();
    recipeProjector.recomputeAll();
    recipeIngredientProjector.recomputeAll();
    recipeDefinitionProjector.recomputeAll();
    recipeSectionProjector.recomputeAll();
    log.info("Resolved projections rebuilt from current canonical facts");
  }
}
