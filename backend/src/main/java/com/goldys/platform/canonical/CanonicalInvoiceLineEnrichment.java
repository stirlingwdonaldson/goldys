package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CanonicalInvoiceLineEnrichment {
  private static final Clock CLOCK = Clock.systemUTC();

  private final CanonicalInvoiceLineRepository repository;

  private final CanonicalInvoiceQuery invoices;

  public CanonicalInvoiceLineEnrichment(
      CanonicalInvoiceLineRepository repository, CanonicalInvoiceQuery invoices) {
    this.repository = repository;
    this.invoices = invoices;
  }

  @Transactional
  public EnrichmentResult enrich(
      String invoiceNumber,
      String stockCode,
      String description,
      String uom,
      BigDecimal unitQuantity,
      BigDecimal packSize,
      BigDecimal wetAmount,
      BigDecimal quantity,
      BigDecimal amountExTax,
      BigDecimal amountIncTax,
      BigDecimal gstAmount,
      BigDecimal taxRate,
      Boolean incGst) {
    invoices.requireUnambiguousNumber(invoiceNumber);
    return enrichAmong(
        repository.lockCurrentByInvoiceNumber(invoiceNumber),
        stockCode,
        description,
        uom,
        unitQuantity,
        packSize,
        wetAmount,
        quantity,
        amountExTax,
        amountIncTax,
        gstAmount,
        taxRate,
        incGst);
  }

  @Transactional
  public EnrichmentResult enrichForInvoice(
      java.util.UUID invoiceId,
      String stockCode,
      String description,
      String uom,
      BigDecimal unitQuantity,
      BigDecimal packSize,
      BigDecimal wetAmount,
      BigDecimal quantity,
      BigDecimal amountExTax,
      BigDecimal amountIncTax,
      BigDecimal gstAmount,
      BigDecimal taxRate,
      Boolean incGst) {
    return enrichAmong(
        repository.lockCurrentByInvoiceId(invoiceId),
        stockCode,
        description,
        uom,
        unitQuantity,
        packSize,
        wetAmount,
        quantity,
        amountExTax,
        amountIncTax,
        gstAmount,
        taxRate,
        incGst);
  }

  private EnrichmentResult enrichAmong(
      List<CanonicalInvoiceLine> lines,
      String stockCode,
      String description,
      String uom,
      BigDecimal unitQuantity,
      BigDecimal packSize,
      BigDecimal wetAmount,
      BigDecimal quantity,
      BigDecimal amountExTax,
      BigDecimal amountIncTax,
      BigDecimal gstAmount,
      BigDecimal taxRate,
      Boolean incGst) {
    InvoiceLineMatcher.Selection selection =
        InvoiceLineMatcher.select(stockCode, description, quantity, amountExTax, candidates(lines));
    return switch (selection.result()) {
      case AMBIGUOUS -> EnrichmentResult.AMBIGUOUS;
      case NO_MATCH -> EnrichmentResult.NO_MATCH;
      case MATCH ->
          enrichLine(
              lines.get(selection.index()),
              uom,
              unitQuantity,
              packSize,
              wetAmount,
              amountIncTax,
              gstAmount,
              taxRate,
              incGst);
    };
  }

  @Transactional(readOnly = true)
  public boolean hasMatch(String invoiceNumber, String stockCode, String description) {
    invoices.requireUnambiguousNumber(invoiceNumber);
    List<CanonicalInvoiceLine> lines = repository.findCurrentByInvoiceNumber(invoiceNumber);
    return InvoiceLineMatcher.select(stockCode, description, null, null, candidates(lines)).result()
        == InvoiceLineMatcher.Result.MATCH;
  }

  private static List<InvoiceLineMatcher.Candidate> candidates(List<CanonicalInvoiceLine> lines) {
    return lines.stream()
        .map(
            l ->
                new InvoiceLineMatcher.Candidate(
                    l.stockCode(), l.productNameKey(), l.quantity(), l.lineTotal()))
        .toList();
  }

  private EnrichmentResult enrichLine(
      CanonicalInvoiceLine l,
      String uom,
      BigDecimal unitQuantity,
      BigDecimal packSize,
      BigDecimal wetAmount,
      BigDecimal amountIncTax,
      BigDecimal gstAmount,
      BigDecimal taxRate,
      Boolean incGst) {
    if (Objects.equals(l.uom(), uom)
        && sameAmount(l.unitQuantity(), unitQuantity)
        && sameAmount(l.packSize(), packSize)
        && sameAmount(l.wetAmount(), wetAmount)
        && sameAmount(l.lineTotalIncTax(), amountIncTax)
        && sameAmount(l.lineGstAmount(), gstAmount)
        && sameAmount(l.lineTaxRate(), taxRate)
        && Objects.equals(l.incGst(), incGst)) {
      return EnrichmentResult.UNCHANGED;
    }
    Instant now = CLOCK.instant();
    l.supersede(now);
    repository.saveAndFlush(l);
    repository.save(
        CanonicalInvoiceLine.create(
            l.logicalEntityId(),
            l.sourceSystem(),
            l.sourceRecordRef(),
            l.rawRecordId(),
            now,
            now,
            l.invoiceNumber(),
            l.invoiceLogicalId(),
            l.invoiceDate(),
            l.productNameKey(),
            l.stockCode(),
            l.quantity(),
            l.unitCost(),
            l.lineTotal(),
            l.category(),
            uom,
            unitQuantity,
            packSize,
            wetAmount,
            amountIncTax,
            gstAmount,
            taxRate,
            incGst,
            l.origin()));
    return EnrichmentResult.ENRICHED;
  }

  private static boolean sameAmount(BigDecimal a, BigDecimal b) {
    if (a == null || b == null) {
      return a == b;
    }
    return a.compareTo(b) == 0;
  }
}
