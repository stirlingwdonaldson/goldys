package com.goldys.platform.canonical;

import java.util.List;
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

  public void recordMissing(List<PaymentInput> inputs) {
    service.recordMissing(inputs);
  }
}
