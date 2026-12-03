package com.goldys.platform.canonical;

import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductMappingIngest {
  private final SourceProductService sourceProducts;
  private final ProductService products;
  private final ProductMappingService mappings;

  public ProductMappingIngest(
      SourceProductService sourceProducts,
      ProductService products,
      ProductMappingService mappings) {
    this.sourceProducts = sourceProducts;
    this.products = products;
    this.mappings = mappings;
  }

  @Transactional
  public UUID mapSourceProduct(SourceProductInput input) {
    SourceProductIdentity source = sourceProducts.record(input);
    var existing = mappings.currentProduct(input.sourceSystem(), source.sourceRecordRef());
    if (existing.isPresent()) return existing.get();
    String hubName = ProductNameKey.normalize(input.name());
    if (hubName.isEmpty()) {
      hubName = "unknown:" + input.sourceSystem() + ":" + input.sourceRecordRef();
    }
    UUID hubId = products.resolve(hubName);
    String confidence = "NAME";
    mappings.map(
        new ProductMappingInput(
            input.sourceSystem(),
            source.sourceRecordRef(),
            hubId,
            confidence,
            "AUTO",
            input.rawRecordId()));
    return hubId;
  }

  public void map(ProductMappingInput input) {
    mappings.map(input);
  }
}
