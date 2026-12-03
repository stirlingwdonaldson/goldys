package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Service;

@Service
public class CanonicalInventoryQuery {
  private final CanonicalInvoiceLineRepository lineRepository;

  private final CanonicalInvoiceQuery invoices;

  public CanonicalInventoryQuery(
      CanonicalInvoiceLineRepository lineRepository, CanonicalInvoiceQuery invoices) {
    this.lineRepository = lineRepository;
    this.invoices = invoices;
  }

  public List<InvoiceLineView> currentInvoiceLines() {
    return lineRepository.findAllCurrent().stream().map(CanonicalInventoryQuery::toView).toList();
  }

  public BigDecimal currentLineTotalForInvoice(String invoiceNumber) {
    invoices.requireUnambiguousNumber(invoiceNumber);
    if (invoiceNumber == null) {
      return BigDecimal.ZERO;
    }
    return lineRepository.findCurrentByInvoiceNumber(invoiceNumber).stream()
        .map(CanonicalInvoiceLine::lineTotal)
        .filter(Objects::nonNull)
        .reduce(BigDecimal.ZERO, BigDecimal::add);
  }

  public BigDecimal currentCsvLineTotalForInvoice(String invoiceNumber) {
    invoices.requireUnambiguousNumber(invoiceNumber);
    if (invoiceNumber == null) {
      return BigDecimal.ZERO;
    }
    return lineRepository.findCurrentCsvByInvoiceNumber(invoiceNumber).stream()
        .map(CanonicalInvoiceLine::lineTotal)
        .filter(Objects::nonNull)
        .reduce(BigDecimal.ZERO, BigDecimal::add);
  }

  public BigDecimal currentCsvLineTotalForInvoiceId(java.util.UUID invoiceId) {
    return lineRepository.findCurrentByInvoiceId(invoiceId).stream()
        .filter(line -> !"PDF".equals(line.origin()))
        .map(CanonicalInvoiceLine::lineTotal)
        .filter(Objects::nonNull)
        .reduce(BigDecimal.ZERO, BigDecimal::add);
  }

  public List<InvoiceLineView> currentInvoiceLinesForDates(Collection<LocalDate> dates) {
    return currentInvoiceLines().stream().filter(v -> dates.contains(v.invoiceDate())).toList();
  }

  public List<EnrichedInvoiceLine> currentEnrichedLines() {
    return lineRepository.findAllCurrent().stream()
        .map(CanonicalInventoryQuery::toEnriched)
        .toList();
  }

  public List<EnrichedInvoiceLine> enrichedLinesForInvoice(java.util.UUID id) {
    return lineRepository.findCurrentByInvoiceId(id).stream()
        .map(CanonicalInventoryQuery::toEnriched)
        .toList();
  }

  private static EnrichedInvoiceLine toEnriched(CanonicalInvoiceLine l) {
    return new EnrichedInvoiceLine(
        l.invoiceNumber(),
        l.invoiceDate(),
        l.productNameKey(),
        l.stockCode(),
        l.quantity(),
        l.unitCost(),
        l.lineTotal(),
        l.uom(),
        l.unitQuantity(),
        l.packSize(),
        l.wetAmount(),
        l.lineTotalIncTax(),
        l.lineGstAmount(),
        l.lineTaxRate(),
        l.incGst(),
        l.invoiceLogicalId(),
        l.category());
  }

  private static InvoiceLineView toView(CanonicalInvoiceLine l) {
    return new InvoiceLineView(
        l.sourceSystem(), l.invoiceNumber(), l.invoiceDate(), l.productNameKey(), l.lineTotal());
  }
}
