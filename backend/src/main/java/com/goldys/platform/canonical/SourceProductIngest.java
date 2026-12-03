package com.goldys.platform.canonical;

import org.springframework.stereotype.Service;

@Service
public class SourceProductIngest {
  private final SourceProductService service;

  public SourceProductIngest(SourceProductService service) {
    this.service = service;
  }

  public SourceProductIdentity record(SourceProductInput input) {
    return service.record(input);
  }
}
