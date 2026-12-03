package com.goldys.platform.canonical;

import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class CanonicalWastageIngest {
  private final CanonicalWastageService service;
  private final InventoryParentPublication publications;

  public CanonicalWastageIngest(
      CanonicalWastageService service, InventoryParentPublication publications) {
    this.service = service;
    this.publications = publications;
  }

  public void publishParent(int parent, List<WastageInput> lines, List<java.util.UUID> pages) {
    publications.wastage(parent, lines, pages);
  }

  public void record(WastageInput input) {
    service.record(input);
  }

  public void recordAll(List<WastageInput> inputs) {
    service.recordAll(inputs);
  }
}
