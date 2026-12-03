package com.goldys.platform.canonical;

import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class SourceProductSaleFactIngest {
  private final SourceProductSaleFactService service;

  public SourceProductSaleFactIngest(SourceProductSaleFactService service) {
    this.service = service;
  }

  public void record(SourceProductSaleFactInput input) {
    service.record(input);
  }

  public void recordAll(List<SourceProductSaleFactInput> inputs) {
    service.recordAll(inputs);
  }

  public void recordReport(List<SourceProductSaleFactInput> inputs, UUID completedRawId) {
    service.recordReport(inputs, completedRawId);
  }
}
