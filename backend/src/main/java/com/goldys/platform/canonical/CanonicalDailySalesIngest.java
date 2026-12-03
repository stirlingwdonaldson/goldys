package com.goldys.platform.canonical;

import org.springframework.stereotype.Service;

@Service
public class CanonicalDailySalesIngest {
  private final CanonicalDailySalesService service;

  public CanonicalDailySalesIngest(CanonicalDailySalesService service) {
    this.service = service;
  }

  public void record(DailySalesInput input) {
    service.record(input);
  }
}
