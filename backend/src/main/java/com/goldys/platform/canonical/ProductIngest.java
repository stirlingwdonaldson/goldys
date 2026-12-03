package com.goldys.platform.canonical;

import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;

@Service
public class ProductIngest {
  private final CanonicalProductService service;

  public ProductIngest(CanonicalProductService service) {
    this.service = service;
  }

  public void recordAll(List<ProductInput> inputs) {
    service.recordAll(inputs);
  }

  public void closeAbsent(Set<Integer> presentProductIds) {
    service.closeAbsent(presentProductIds);
  }
}
