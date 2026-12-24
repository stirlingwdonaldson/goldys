package com.goldys.platform.architecture;

import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAPackage;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.simpleNameEndingWith;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.goldys.platform.semantic.DeletedSaleMetricsQuery;
import com.goldys.platform.semantic.InventoryMetricsQuery;
import com.goldys.platform.semantic.InventoryObservationQuery;
import com.goldys.platform.semantic.InvoiceLineMetricsQuery;
import com.goldys.platform.semantic.LabourMetricsQuery;
import com.goldys.platform.semantic.PaymentMetricsQuery;
import com.goldys.platform.semantic.ProductCategoryMetricsQuery;
import com.goldys.platform.semantic.RecipeIngredientMetricsQuery;
import com.goldys.platform.semantic.RecipeMetricsQuery;
import com.goldys.platform.semantic.ReservationMetricsQuery;
import com.goldys.platform.semantic.ReviewMetricsQuery;
import com.goldys.platform.semantic.SaleItemMetricsQuery;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;

@AnalyzeClasses(
    packages = "com.goldys.platform",
    importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureBoundariesTest {
  @ArchTest
  static final ArchRule processingEvidenceDoesNotReadBusinessTruth =
      noClasses()
          .that()
          .haveSimpleNameContaining("ProcessingAttemptEvidence")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("..canonical..", "..connectors..", "..reporting..");

  @ArchTest
  static final ArchRule tandaRemainsAnIsolatedReadOnlyAdapter =
      noClasses()
          .that()
          .resideInAPackage("..connectors.tanda..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage(
              "..api..",
              "..application..",
              "..reconciliation..",
              "..reporting..",
              "..connectors.ctb..",
              "..connectors.opentable..",
              "..connectors.lightspeed..");

  @ArchTest
  static final ArchRule portalScraperIntakeIsIsolated =
      noClasses()
          .that()
          .resideInAPackage("..connectors.portal..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage(
              "..api..",
              "..application..",
              "..reconciliation..",
              "..reporting..",
              "..connectors.ctb..",
              "..connectors.lightspeed..",
              "..connectors.opentable..",
              "..connectors.tanda..");

  @ArchTest
  static final ArchRule canonicalLabourDoesNotDependOnTandaAdapter =
      noClasses()
          .that()
          .resideInAPackage("..canonical..")
          .should()
          .dependOnClassesThat()
          .resideInAPackage("..connectors.tanda..");

  @ArchTest
  static final ArchRule workspaceNeverReadsSourcePersistence =
      noClasses()
          .that()
          .resideInAPackage("..workspace..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage(
              "..canonical..", "..ingestion..", "..reconciliation..", "org.springframework.ai..");

  @ArchTest
  static final ArchRule semanticIsALeaf =
      noClasses()
          .that()
          .resideInAPackage("..semantic..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage(
              "..api..",
              "..application..",
              "..reporting..",
              "..conversational..",
              "..reconciliation..",
              "..canonical..",
              "..ingestion..",
              "..auth..",
              "..connectors..",
              "..widget..",
              "..dashboard..");

  @ArchTest
  static final ArchRule catalogIsALeaf =
      noClasses()
          .that()
          .resideInAPackage("..semantic.catalog..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage(
              "..api..",
              "..application..",
              "..reporting..",
              "..conversational..",
              "..reconciliation..",
              "..canonical..",
              "..ingestion..",
              "..auth..",
              "..connectors..",
              "..widget..",
              "..dashboard..");

  @ArchTest
  static final ArchRule widgetContractIsALeaf =
      noClasses()
          .that()
          .resideInAPackage("..widget..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage(
              "..api..",
              "..application..",
              "..reporting..",
              "..conversational..",
              "..reconciliation..",
              "..canonical..",
              "..ingestion..",
              "..auth..",
              "..connectors..",
              "..semantic..",
              "..dashboard..");

  @ArchTest
  static final ArchRule apiDoesNotReadCanonical =
      noClasses()
          .that()
          .resideInAPackage("..api..")
          .should()
          .dependOnClassesThat()
          .resideInAPackage("..canonical..")
          .orShould()
          .dependOnClassesThat()
          .haveFullyQualifiedName("com.goldys.platform.ingestion.RawLedgerQuery");

  @ArchTest
  static final ArchRule reportingConsumesSemanticOnly =
      noClasses()
          .that()
          .resideInAPackage("..reporting..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("..canonical..", "..reconciliation..");

  @ArchTest
  static final ArchRule conversationalDoesNotReachPersistence =
      noClasses()
          .that()
          .resideInAPackage("..conversational..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("..canonical..", "..reconciliation..", "..ingestion..");

  @ArchTest
  static final ArchRule reservationControllerDoesNotReadCanonical =
      noClasses()
          .that()
          .haveFullyQualifiedName("com.goldys.platform.api.ReservationController")
          .should()
          .dependOnClassesThat()
          .resideInAPackage("..canonical..");

  @ArchTest
  static final ArchRule reservationToolConsumesSemanticOnly =
      noClasses()
          .that()
          .haveFullyQualifiedName("com.goldys.platform.reporting.GetReservationSummaryTool")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("..canonical..", "..reconciliation..");

  @ArchTest
  static final ArchRule reservationMetricsImplementedInReconciliation =
      classes()
          .that()
          .implement(ReservationMetricsQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule dataCompletenessImplementedInReconciliation =
      classes()
          .that()
          .implement(com.goldys.platform.semantic.DataCompletenessQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule dataCompletenessReadsThroughSemantic =
      noClasses()
          .that()
          .haveFullyQualifiedName("com.goldys.platform.application.DataCompletenessService")
          .or()
          .haveFullyQualifiedName("com.goldys.platform.api.DataCompletenessController")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("..canonical..", "..reconciliation..", "..ingestion..");

  @ArchTest
  static final ArchRule labourControllerDoesNotReadCanonical =
      noClasses()
          .that()
          .haveFullyQualifiedName("com.goldys.platform.api.LabourController")
          .should()
          .dependOnClassesThat()
          .resideInAPackage("..canonical..");

  @ArchTest
  static final ArchRule labourToolConsumesSemanticOnly =
      noClasses()
          .that()
          .haveFullyQualifiedName("com.goldys.platform.reporting.GetLabourVarianceTool")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("..canonical..", "..reconciliation..");

  @ArchTest
  static final ArchRule labourMetricsImplementedInReconciliation =
      classes()
          .that()
          .implement(LabourMetricsQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule staffShiftsImplementedInReconciliation =
      classes()
          .that()
          .implement(com.goldys.platform.semantic.StaffShiftQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule namedStaffShiftsStayOutOfAiAndExports =
      noClasses()
          .that()
          .resideInAnyPackage(
              "..reporting..", "..conversational..", "..workspace..", "..query..", "..dashboard..")
          .should()
          .dependOnClassesThat()
          .haveFullyQualifiedName("com.goldys.platform.semantic.StaffShiftQuery");

  @ArchTest
  static final ArchRule inventoryControllerDoesNotReadCanonical =
      noClasses()
          .that()
          .haveFullyQualifiedName("com.goldys.platform.api.InventoryController")
          .should()
          .dependOnClassesThat()
          .resideInAPackage("..canonical..");

  @ArchTest
  static final ArchRule inventoryToolConsumesSemanticOnly =
      noClasses()
          .that()
          .haveFullyQualifiedName("com.goldys.platform.reporting.GetInventorySummaryTool")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("..canonical..", "..reconciliation..");

  @ArchTest
  static final ArchRule inventoryObservationsImplementedInReconciliation =
      classes()
          .that()
          .implement(InventoryObservationQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule stockVarianceImplementedInReconciliation =
      classes()
          .that()
          .implement(com.goldys.platform.semantic.StockVarianceQuery.class)
          .or()
          .implement(com.goldys.platform.semantic.StocktakeIntervalsQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule inventoryMetricsImplementedInReconciliation =
      classes()
          .that()
          .implement(InventoryMetricsQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule invoiceLineMetricsImplementedInReconciliation =
      classes()
          .that()
          .implement(InvoiceLineMetricsQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule paymentMetricsImplementedInReconciliation =
      classes()
          .that()
          .implement(PaymentMetricsQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule paymentImportQualificationImplementedInReconciliation =
      classes()
          .that()
          .implement(com.goldys.platform.semantic.PaymentImportQualification.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule deletedSaleMetricsImplementedInReconciliation =
      classes()
          .that()
          .implement(DeletedSaleMetricsQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule saleItemMetricsImplementedInReconciliation =
      classes()
          .that()
          .implement(SaleItemMetricsQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule receiptGroupsImplementedInReconciliation =
      classes()
          .that()
          .implement(com.goldys.platform.semantic.ReceiptGroupQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule saleItemListsImplementedInReconciliation =
      classes()
          .that()
          .implement(com.goldys.platform.semantic.SaleItemListQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule recipeControllerDoesNotReadCanonical =
      noClasses()
          .that()
          .haveFullyQualifiedName("com.goldys.platform.api.RecipeController")
          .should()
          .dependOnClassesThat()
          .resideInAPackage("..canonical..");

  @ArchTest
  static final ArchRule recipeToolConsumesSemanticOnly =
      noClasses()
          .that()
          .haveFullyQualifiedName("com.goldys.platform.reporting.GetRecipeCostingTool")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("..canonical..", "..reconciliation..");

  @ArchTest
  static final ArchRule recipeMetricsImplementedInReconciliation =
      classes()
          .that()
          .implement(RecipeMetricsQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule recipeIngredientControllerDoesNotReadCanonical =
      noClasses()
          .that()
          .haveFullyQualifiedName("com.goldys.platform.api.RecipeIngredientController")
          .should()
          .dependOnClassesThat()
          .resideInAPackage("..canonical..");

  @ArchTest
  static final ArchRule recipeIngredientToolConsumesSemanticOnly =
      noClasses()
          .that()
          .haveFullyQualifiedName("com.goldys.platform.reporting.GetRecipeIngredientsTool")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("..canonical..", "..reconciliation..");

  @ArchTest
  static final ArchRule recipeIngredientMetricsImplementedInReconciliation =
      classes()
          .that()
          .implement(RecipeIngredientMetricsQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule dashboardLayerDoesNotReachPersistenceOrApi =
      noClasses()
          .that()
          .resideInAPackage("..dashboard..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("..reconciliation..", "..canonical..", "..ingestion..", "..api..");

  @ArchTest
  static final ArchRule conversationalDoesNotReachDashboardRepositories =
      noClasses()
          .that()
          .resideInAPackage("..conversational..")
          .should()
          .dependOnClassesThat(
              resideInAPackage("..dashboard..").and(simpleNameEndingWith("Repository")));

  @ArchTest
  static final ArchRule platformMapDoesNotReadCanonicalOrReconciliation =
      noClasses()
          .that()
          .haveFullyQualifiedName("com.goldys.platform.application.PlatformMapService")
          .or()
          .haveFullyQualifiedName("com.goldys.platform.api.PlatformMapController")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("..canonical..", "..reconciliation..");

  @ArchTest
  static final ArchRule networkGraphRecordsLiveInSemantic =
      classes()
          .that()
          .haveSimpleNameStartingWith("Network")
          .and()
          .haveSimpleNameEndingWith("Dto")
          .should()
          .resideInAPackage("..semantic..");

  @ArchTest
  static final ArchRule queryPackageDoesNotReachPersistenceOrDelivery =
      noClasses()
          .that()
          .resideInAPackage("com.goldys.platform.query..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage(
              "..canonical..",
              "..reconciliation..",
              "..ingestion..",
              "..connectors..",
              "..reporting..",
              "..conversational..",
              "..dashboard..",
              "..widget..",
              "..forecasting..",
              "..classification..");

  @ArchTest
  static final ArchRule apiDoesNotReachQueryPackage =
      noClasses()
          .that()
          .resideInAPackage("..api..")
          .should()
          .dependOnClassesThat()
          .resideInAPackage("com.goldys.platform.query..");

  @ArchTest
  static final ArchRule forecastingIsALeaf =
      noClasses()
          .that()
          .resideInAPackage("..forecasting..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage(
              "..reconciliation..",
              "..canonical..",
              "..ingestion..",
              "..api..",
              "..application..",
              "..dashboard..",
              "..reporting..",
              "..connectors..",
              "..widget..",
              "..config..",
              "..metrics..");

  @ArchTest
  static final ArchRule forecastingApplicationServiceBridgesForecasting =
      classes()
          .that()
          .haveFullyQualifiedName("com.goldys.platform.application.ForecastingApplicationService")
          .should()
          .dependOnClassesThat()
          .resideInAPackage("..forecasting..");

  @ArchTest
  static final ArchRule openTableBrowserIsReachedOnlyThroughTheApplicationService =
      noClasses()
          .that()
          .resideInAnyPackage("..api..", "..conversational..", "..reporting..", "..dashboard..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage(
              "com.goldys.platform.connectors.opentable.session..",
              "com.goldys.platform.connectors.opentable.cdp..");

  @ArchTest
  static final ArchRule forecastingControllerDoesNotReadCanonical =
      noClasses()
          .that()
          .haveFullyQualifiedName("com.goldys.platform.api.ForecastingController")
          .should()
          .dependOnClassesThat()
          .resideInAPackage("..canonical..")
          .orShould()
          .dependOnClassesThat()
          .haveFullyQualifiedName("com.goldys.platform.ingestion.RawLedgerQuery");

  @ArchTest
  static final ArchRule classificationDoesNotReachHigherPackages =
      noClasses()
          .that()
          .resideInAPackage("..classification..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage(
              "..api..",
              "..application..",
              "..reporting..",
              "..conversational..",
              "..reconciliation..",
              "..ingestion..",
              "..connectors..",
              "..dashboard..",
              "..widget..",
              "..forecasting..",
              "..config..",
              "..metrics..");

  @ArchTest
  static final ArchRule apiDoesNotReachClassification =
      noClasses()
          .that()
          .resideInAPackage("..api..")
          .should()
          .dependOnClassesThat()
          .resideInAPackage("..classification..");

  @ArchTest
  static final ArchRule reportingDoesNotReachClassification =
      noClasses()
          .that()
          .resideInAPackage("..reporting..")
          .should()
          .dependOnClassesThat()
          .resideInAPackage("..classification..");

  @ArchTest
  static final ArchRule productCategoryMetricsImplementedInClassification =
      classes()
          .that()
          .implement(ProductCategoryMetricsQuery.class)
          .should()
          .resideInAPackage("..classification..");

  @ArchTest
  static final ArchRule reviewMetricsQueryImplementedInClassification =
      classes()
          .that()
          .implement(ReviewMetricsQuery.class)
          .should()
          .resideInAPackage("..classification..");

  @ArchTest
  static final ArchRule recipeCompositionImplementedInReconciliation =
      classes()
          .that()
          .implement(com.goldys.platform.semantic.RecipeCompositionQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule saleCostingUsesResolvedSemanticBoundary =
      classes()
          .that()
          .implement(com.goldys.platform.semantic.SaleCostingQuery.class)
          .should()
          .resideInAPackage("..reconciliation..");

  @ArchTest
  static final ArchRule saleCostingServiceDoesNotBypassResolvedQuery =
      noClasses()
          .that()
          .haveFullyQualifiedName("com.goldys.platform.application.SaleCostingService")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("..canonical..", "..ingestion..", "..reconciliation..");
}
