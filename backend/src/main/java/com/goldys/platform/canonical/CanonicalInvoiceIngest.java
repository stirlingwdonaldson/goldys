package com.goldys.platform.canonical;

import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CanonicalInvoiceIngest {
  private final CanonicalInvoiceService service;

  private final CanonicalInvoiceLineService lines;

  public CanonicalInvoiceIngest(
      CanonicalInvoiceService service, CanonicalInvoiceLineService lines) {
    this.service = service;
    this.lines = lines;
  }

  public InvoiceIdentity record(InvoiceInput input) {
    return service.record(input);
  }

  @Transactional
  public InvoiceIdentity recordCsv(
      InvoiceInput header, List<InvoiceLineInput> inputs, boolean completeSnapshot) {
    if (header.invoiceNumber() == null
        || header.invoiceNumber().isBlank()
        || header.invoiceNumber().trim().equalsIgnoreCase("unknown")) {
      throw new InvoiceIdentityWithheldException();
    }
    var observation = service.recordCsvHeader(header);
    InvoiceIdentity identity = observation.identity();
    lines.recordCsvInvoice(
        identity,
        header.invoiceNumber(),
        inputs.stream().map(input -> input.forInvoice(identity)).toList(),
        completeSnapshot,
        observation.previousAmountExTax(),
        header.amountExTax());
    return identity;
  }
}
