package com.goldys.platform.canonical;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CanonicalInvoiceIngest {
  private static final Clock VENUE_CLOCK = Clock.system(ZoneId.of("Australia/Melbourne"));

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
    var holdReason =
        InvoicePlausibility.holdReason(
            header.invoiceNumber(), header.invoiceDate(), LocalDate.now(VENUE_CLOCK));
    if (holdReason.isPresent()) {
      throw new InvoicePlaceholderHeldException(holdReason.get());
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
