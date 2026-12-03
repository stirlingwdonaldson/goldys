package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.CanonicalProductQuery;
import com.goldys.platform.canonical.CanonicalRecipeCostQuery;
import com.goldys.platform.canonical.CanonicalSaleItemQuery;
import com.goldys.platform.canonical.CanonicalSaleRecipeLinkQuery;
import com.goldys.platform.canonical.ProductNameKey;
import com.goldys.platform.canonical.ProductView;
import com.goldys.platform.canonical.RecipeCostView;
import com.goldys.platform.canonical.SaleItemPriceView;
import com.goldys.platform.canonical.SaleRecipeLinkView;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RecipeProjector {
  private static final Clock CLOCK = Clock.systemUTC();
  private static final Logger log = LoggerFactory.getLogger(RecipeProjector.class);

  private static final String ON_MENU = "ON_MENU";
  private static final String UNKNOWN = "UNKNOWN";
  private static final String CURRENT = "CURRENT";
  private static final String HISTORICAL = "HISTORICAL";
  private static final String NONE = "NONE";

  private final CanonicalRecipeCostQuery recipeCosts;
  private final CanonicalSaleRecipeLinkQuery links;
  private final CanonicalSaleItemQuery saleItems;
  private final CanonicalProductQuery products;
  private final ResolvedRecipeRepository resolved;

  public RecipeProjector(
      CanonicalRecipeCostQuery recipeCosts,
      CanonicalSaleRecipeLinkQuery links,
      CanonicalSaleItemQuery saleItems,
      CanonicalProductQuery products,
      ResolvedRecipeRepository resolved) {
    this.recipeCosts = recipeCosts;
    this.links = links;
    this.saleItems = saleItems;
    this.products = products;
    this.resolved = resolved;
  }

  @Transactional
  public void recomputeAll() {
    long started = System.nanoTime();
    log.info("Rebuilding recipe projection");
    resolved.deleteAllInBatch();

    Map<String, PriceInfo> byName = priceIndex();

    Set<Integer> sellableProductIds = new HashSet<>();
    for (ProductView p : products.currentProducts()) {
      if (!p.isModifier() && p.sellPriceIncTax() != null && p.sellPriceIncTax().signum() >= 0) {
        sellableProductIds.add(p.productId());
      }
    }

    Map<Integer, List<SaleRecipeLinkView>> linksByRecipe = new HashMap<>();
    for (SaleRecipeLinkView link : links.currentLinks()) {
      linksByRecipe.computeIfAbsent(link.recipeId(), k -> new ArrayList<>()).add(link);
    }

    Instant now = CLOCK.instant();
    List<ResolvedRecipe> rows = new ArrayList<>();
    List<RecipeCostView> costs = recipeCosts.currentRecipeCosts();
    for (RecipeCostView c : costs) {
      List<SaleRecipeLinkView> recipeLinks = linksByRecipe.getOrDefault(c.recipeId(), List.of());
      List<SaleRecipeLinkView> active = new ArrayList<>();
      List<SaleRecipeLinkView> inactive = new ArrayList<>();
      for (SaleRecipeLinkView link : recipeLinks) {
        if (Boolean.FALSE.equals(link.isRecipeActive())) {
          inactive.add(link);
        } else {
          active.add(link);
        }
      }

      boolean anyPresent =
          recipeLinks.stream()
              .anyMatch(
                  l ->
                      l.lightspeedProductId() != null
                          && sellableProductIds.contains(l.lightspeedProductId()));
      String menuState = anyPresent ? ON_MENU : UNKNOWN;

      boolean offMenuByActive = active.isEmpty() && !recipeLinks.isEmpty();
      String folder = active.isEmpty() ? null : active.get(0).recipeFolderName();

      List<String> currentKeys = new ArrayList<>();
      for (SaleRecipeLinkView link : active) {
        currentKeys.add(ProductNameKey.normalize(link.saleItemStockDescription()));
      }
      if (!offMenuByActive) {
        currentKeys.add(ProductNameKey.normalize(c.recipeName()));
      }
      List<BigDecimal> currentPrices = new ArrayList<>();
      List<BigDecimal> currentCosts = new ArrayList<>();
      for (String key : currentKeys) {
        PriceInfo info = byName.get(key);
        if (info != null) {
          currentPrices.add(info.price());
          currentCosts.add(info.cost());
        }
      }
      BigDecimal menuPrice = mode(currentPrices);
      BigDecimal actualCost = mode(currentCosts);

      List<String> historicalKeys = new ArrayList<>();
      for (SaleRecipeLinkView link : inactive) {
        historicalKeys.add(ProductNameKey.normalize(link.saleItemStockDescription()));
      }
      historicalKeys.add(ProductNameKey.normalize(c.recipeName()));

      LocalDate lastSoldDate = null;
      for (String key : historicalKeys) {
        PriceInfo info = byName.get(key);
        if (info != null
            && info.lastSoldDate() != null
            && (lastSoldDate == null || info.lastSoldDate().isAfter(lastSoldDate))) {
          lastSoldDate = info.lastSoldDate();
        }
      }
      BigDecimal lastSoldPrice = null;
      BigDecimal lastSoldCost = null;
      if (lastSoldDate != null) {
        List<BigDecimal> datedPrices = new ArrayList<>();
        List<BigDecimal> datedCosts = new ArrayList<>();
        for (String key : historicalKeys) {
          PriceInfo info = byName.get(key);
          if (info != null && lastSoldDate.equals(info.lastSoldDate())) {
            datedPrices.add(info.lastSoldPrice());
            datedCosts.add(info.lastSoldCost());
          }
        }
        lastSoldPrice = mode(datedPrices);
        lastSoldCost = mode(datedCosts);
      }

      String priceSource;
      BigDecimal menuPriceOut;
      BigDecimal actualCostOut;
      BigDecimal lastSoldPriceOut;
      BigDecimal lastSoldCostOut;
      LocalDate lastSoldDateOut;
      if (menuPrice != null) {
        priceSource = CURRENT;
        menuPriceOut = menuPrice;
        actualCostOut = actualCost;
        lastSoldPriceOut = null;
        lastSoldCostOut = null;
        lastSoldDateOut = null;
      } else if (lastSoldPrice != null) {
        priceSource = HISTORICAL;
        menuPriceOut = null;
        actualCostOut = null;
        lastSoldPriceOut = lastSoldPrice;
        lastSoldCostOut = lastSoldCost;
        lastSoldDateOut = lastSoldDate;
      } else {
        priceSource = NONE;
        menuPriceOut = null;
        actualCostOut = null;
        lastSoldPriceOut = null;
        lastSoldCostOut = null;
        lastSoldDateOut = null;
      }

      rows.add(
          new ResolvedRecipe(
              c.recipeId(),
              c.recipeName(),
              folder,
              c.costPerPortion(),
              c.costPerPortionInclLabour(),
              c.totalCost(),
              c.portionSize(),
              c.portionSizeValue(),
              menuPriceOut,
              actualCostOut,
              menuState,
              priceSource,
              lastSoldPriceOut,
              lastSoldCostOut,
              lastSoldDateOut,
              "SINGLE_SOURCE",
              "CTB",
              now));
    }
    Map<Integer, RecipeCostView> costInputs = new HashMap<>();
    costs.forEach(c -> costInputs.put(c.recipeId(), c));
    for (ResolvedRecipe row : rows) {
      RecipeCostView cost = costInputs.get(row.recipeId());
      Set<String> names = new HashSet<>();
      var recipeLinks = linksByRecipe.getOrDefault(row.recipeId(), List.of());
      if (recipeLinks.stream().anyMatch(l -> !Boolean.FALSE.equals(l.isRecipeActive()))
          || recipeLinks.isEmpty()) names.add(ProductNameKey.normalize(row.recipeName()));
      recipeLinks.forEach(l -> names.add(ProductNameKey.normalize(l.saleItemStockDescription())));
      var priceEvidence =
          names.stream()
              .map(byName::get)
              .filter(java.util.Objects::nonNull)
              .flatMap(p -> p.evidence().stream())
              .distinct()
              .toList();
      row.evidence(cost.evidence() == null ? List.of() : List.of(cost.evidence()), priceEvidence);
    }
    resolved.saveAll(rows);
    log.info(
        "Prepared recipe projection: {} recipes in {} ms",
        rows.size(),
        (System.nanoTime() - started) / 1_000_000);
  }

  private Map<String, PriceInfo> priceIndex() {
    Map<String, List<SaleItemPriceView>> itemsByName = new LinkedHashMap<>();
    for (SaleItemPriceView p : saleItems.currentSaleItemPrices()) {
      itemsByName
          .computeIfAbsent(ProductNameKey.normalize(p.itemName()), k -> new ArrayList<>())
          .add(p);
    }

    Map<String, PriceInfo> index = new LinkedHashMap<>();
    for (Map.Entry<String, List<SaleItemPriceView>> entry : itemsByName.entrySet()) {
      List<SaleItemPriceView> items = entry.getValue();
      List<BigDecimal> prices = new ArrayList<>();
      List<BigDecimal> costs = new ArrayList<>();
      LocalDate lastSoldDate = null;
      for (SaleItemPriceView p : items) {
        prices.add(p.soldPriceIncTax());
        costs.add(p.costIncTax());
        if (p.tradingDate() != null
            && (lastSoldDate == null || p.tradingDate().isAfter(lastSoldDate))) {
          lastSoldDate = p.tradingDate();
        }
      }
      BigDecimal lastSoldPrice = null;
      BigDecimal lastSoldCost = null;
      if (lastSoldDate != null) {
        List<BigDecimal> datedPrices = new ArrayList<>();
        List<BigDecimal> datedCosts = new ArrayList<>();
        for (SaleItemPriceView p : items) {
          if (lastSoldDate.equals(p.tradingDate())) {
            datedPrices.add(p.soldPriceIncTax());
            datedCosts.add(p.costIncTax());
          }
        }
        lastSoldPrice = mode(datedPrices);
        lastSoldCost = mode(datedCosts);
      }
      index.put(
          entry.getKey(),
          new PriceInfo(
              mode(prices),
              mode(costs),
              lastSoldDate,
              lastSoldPrice,
              lastSoldCost,
              captureEvidence(items)));
    }
    return index;
  }

  private static List<com.goldys.platform.semantic.RecipeEvidence> captureEvidence(
      List<SaleItemPriceView> items) {
    Map<java.util.UUID, List<com.goldys.platform.semantic.RecipeEvidence>> groups =
        new LinkedHashMap<>();
    items.stream()
        .map(SaleItemPriceView::evidence)
        .filter(java.util.Objects::nonNull)
        .forEach(e -> groups.computeIfAbsent(e.rawRecordId(), id -> new ArrayList<>()).add(e));
    return groups.values().stream()
        .map(
            group -> {
              var e = group.getFirst();
              return new com.goldys.platform.semantic.RecipeEvidence(
                  e.rawRecordId(),
                  e.sourceSystem(),
                  e.fetcher(),
                  e.endpoint(),
                  e.sourceRecordRef(),
                  e.capturedAt(),
                  e.ingestionRunId(),
                  e.sha256(),
                  group.stream().flatMap(v -> v.entityRefs().stream()).distinct().toList());
            })
        .toList();
  }

  private static BigDecimal mode(List<BigDecimal> values) {
    Map<BigDecimal, Long> counts = new LinkedHashMap<>();
    for (BigDecimal v : values) {
      if (v != null) {
        counts.merge(v, 1L, Long::sum);
      }
    }
    BigDecimal best = null;
    long bestCount = -1;
    for (Map.Entry<BigDecimal, Long> e : counts.entrySet()) {
      if (e.getValue() > bestCount) {
        bestCount = e.getValue();
        best = e.getKey();
      }
    }
    return best;
  }

  private record PriceInfo(
      BigDecimal price,
      BigDecimal cost,
      LocalDate lastSoldDate,
      BigDecimal lastSoldPrice,
      BigDecimal lastSoldCost,
      List<com.goldys.platform.semantic.RecipeEvidence> evidence) {}
}
