package com.goldys.platform.canonical;

import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class SaleRecipeLinkIngest {
  private final CanonicalSaleRecipeLinkService service;

  public SaleRecipeLinkIngest(CanonicalSaleRecipeLinkService service) {
    this.service = service;
  }

  public void record(SaleRecipeLinkInput input) {
    service.record(input);
  }

  public void recordAll(List<SaleRecipeLinkInput> inputs) {
    service.recordAll(inputs);
  }

  public void setProductId(int saleItemRecipeId, Integer lightspeedProductId) {
    service.setProductId(saleItemRecipeId, lightspeedProductId);
  }
}
