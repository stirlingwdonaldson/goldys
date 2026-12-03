package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class CanonicalInvoiceLineIngest {
  private final CanonicalInvoiceLineService service;

  public CanonicalInvoiceLineIngest(CanonicalInvoiceLineService service) {
    this.service = service;
  }

  public void record(InvoiceLineInput input) {
    service.record(input);
  }

  public int backfillInvoiceLogicalId() {
    return service.backfillInvoiceLogicalId();
  }

  public int convergeCsvLines(UUID invoiceLogicalId, Set<String> currentSourceRefs) {
    return service.convergeCsvLines(invoiceLogicalId, currentSourceRefs);
  }

  public int supersedePdfOriginLines(String invoiceNumber) {
    return service.supersedePdfOriginLines(invoiceNumber);
  }

  public int prunePdfOriginLines(
      String invoiceNumber, BigDecimal allowedSum, BigDecimal tolerance) {
    return service.prunePdfOriginLines(invoiceNumber, allowedSum, tolerance);
  }

  public int supersedePdfOriginLines(UUID invoiceId) {
    return service.supersedePdfOriginLines(invoiceId);
  }

  public int prunePdfOriginLines(UUID invoiceId, BigDecimal allowedSum, BigDecimal tolerance) {
    return service.prunePdfOriginLines(invoiceId, allowedSum, tolerance);
  }
}
