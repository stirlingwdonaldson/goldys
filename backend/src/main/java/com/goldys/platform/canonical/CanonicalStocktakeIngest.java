package com.goldys.platform.canonical;

import org.springframework.stereotype.Service;

@Service
public class CanonicalStocktakeIngest {
  private final CanonicalStocktakeService service;

  public CanonicalStocktakeIngest(CanonicalStocktakeService service) {
    this.service = service;
  }

  public void record(StocktakeInput input) {
    service.record(input);
  }
}
