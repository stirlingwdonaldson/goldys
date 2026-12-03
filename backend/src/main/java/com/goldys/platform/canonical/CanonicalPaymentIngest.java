package com.goldys.platform.canonical;

import org.springframework.stereotype.Service;

@Service
public class CanonicalPaymentIngest {
  private final CanonicalPaymentService service;

  public CanonicalPaymentIngest(CanonicalPaymentService service) {
    this.service = service;
  }

  public void record(PaymentInput input) {
    service.record(input);
  }
}
