package com.goldys.platform.connectors.lightspeed;

import com.goldys.platform.canonical.CanonicalProductQuery;
import com.goldys.platform.canonical.CanonicalSaleRecipeLinkQuery;
import com.goldys.platform.canonical.ProductAliasQuery;
import com.goldys.platform.canonical.ProductNameKey;
import com.goldys.platform.canonical.ProductView;
import com.goldys.platform.canonical.SaleRecipeLinkIngest;
import com.goldys.platform.canonical.SaleRecipeLinkView;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.springframework.stereotype.Service;

@Service
public class RecipeProductMatcher {
  private final CanonicalProductQuery productQuery;
  private final ProductAliasQuery aliasQuery;
  private final CanonicalSaleRecipeLinkQuery linkQuery;
  private final SaleRecipeLinkIngest linkIngest;

  public RecipeProductMatcher(
      CanonicalProductQuery productQuery,
      ProductAliasQuery aliasQuery,
      CanonicalSaleRecipeLinkQuery linkQuery,
      SaleRecipeLinkIngest linkIngest) {
    this.productQuery = productQuery;
    this.aliasQuery = aliasQuery;
    this.linkQuery = linkQuery;
    this.linkIngest = linkIngest;
  }

  public void match() {
    var products = productQuery.currentProducts();
    Set<Integer> currentIds = new HashSet<>();
    Map<String, Integer> productByName = new HashMap<>();
    for (ProductView p : products) {
      currentIds.add(p.productId());
      productByName.put(ProductNameKey.normalize(p.productName()), p.productId());
    }

    for (SaleRecipeLinkView link : linkQuery.currentLinks()) {
      Integer existing = link.lightspeedProductId();
      Integer target = existing;
      if (existing == null || !currentIds.contains(existing)) {
        String key = ProductNameKey.normalize(link.saleItemStockDescription());
        if (productByName.containsKey(key)) {
          target = productByName.get(key);
        } else {
          String canonical = aliasQuery.lookupCanonical(key).orElse(null);
          if (canonical != null && productByName.containsKey(canonical)) {
            target = productByName.get(canonical);
          }
        }
      }
      if (!Objects.equals(target, existing)) {
        linkIngest.setProductId(link.saleItemRecipeId(), target);
      }
    }
  }
}
