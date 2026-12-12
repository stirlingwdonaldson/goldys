package com.goldys.platform.canonical;

import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class CanonicalStockOrderIngest {
  private final CanonicalStockOrderService service;

  public CanonicalStockOrderIngest(CanonicalStockOrderService service) {
    this.service = service;
  }

  /** Records a complete, validated header population in one transaction. */
  public void recordAll(List<StockOrderInput> inputs) {
    service.recordAll(inputs);
  }
}
