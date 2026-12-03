package com.goldys.platform.canonical;

import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class CanonicalSaleRecipeLinkQuery {
  private final CanonicalSaleRecipeLinkRepository repository;

  public CanonicalSaleRecipeLinkQuery(CanonicalSaleRecipeLinkRepository repository) {
    this.repository = repository;
  }

  public List<SaleRecipeLinkView> currentLinks() {
    return repository.findAllCurrent().stream().map(this::toView).toList();
  }

  private SaleRecipeLinkView toView(CanonicalSaleRecipeLink l) {
    return new SaleRecipeLinkView(
        l.recipeId(),
        l.recipeName(),
        l.recipeFolderName(),
        l.saleItemStockDescription(),
        l.isRecipeActive(),
        l.saleItemRecipeId(),
        l.lightspeedProductId());
  }
}
