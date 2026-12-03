package com.goldys.platform.canonical;

import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class CanonicalStockCountIngest {
  private final CanonicalStockCountService service;
  private final InventoryParentPublication publications;

  public CanonicalStockCountIngest(
      CanonicalStockCountService service, InventoryParentPublication publications) {
    this.service = service;
    this.publications = publications;
  }

  public void publishStocktake(
      StocktakeInput header, List<StockCountInput> lines, List<java.util.UUID> pages) {
    publications.stocktake(header, lines, pages);
  }

  public void record(StockCountInput input) {
    service.record(input);
  }

  public void recordAll(List<StockCountInput> inputs) {
    service.recordAll(inputs);
  }
}
