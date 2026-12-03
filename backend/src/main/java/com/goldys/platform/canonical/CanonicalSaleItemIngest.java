package com.goldys.platform.canonical;

import org.springframework.stereotype.Service;

@Service
public class CanonicalSaleItemIngest {
  private final CanonicalSaleItemService service;

  public CanonicalSaleItemIngest(CanonicalSaleItemService service) {
    this.service = service;
  }

  public boolean recordMissing(SaleItemInput input) {
    return service.recordMissing(input);
  }

  public void record(SaleItemInput input) {
    service.record(input);
  }
}
