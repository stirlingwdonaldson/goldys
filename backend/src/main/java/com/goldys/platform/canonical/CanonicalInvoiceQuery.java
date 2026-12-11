package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class CanonicalInvoiceQuery {
  private final CanonicalInvoiceRepository repository;
  private final CanonicalInvoiceLineRepository lineRepository;

  public CanonicalInvoiceQuery(
      CanonicalInvoiceRepository repository, CanonicalInvoiceLineRepository lineRepository) {
    this.repository = repository;
    this.lineRepository = lineRepository;
  }

  public boolean hasAmbiguousInvoiceNumber(String number) {
    return number != null
        && repository.currentLogicalIdsByInvoiceNumber(number).stream().distinct().count() > 1;
  }

  public void requireUnambiguousNumber(String number) {
    if (hasAmbiguousInvoiceNumber(number))
      throw new IllegalArgumentException(
          "Ambiguous invoice number: use supplier-qualified identity");
  }

  public Optional<BigDecimal> amountExTaxForInvoiceId(UUID id) {
    return repository.currentByLogicalId(id).map(CanonicalInvoice::amountExTax);
  }

  public boolean isKnownInvoice(String invoiceNumber) {
    requireUnambiguousNumber(invoiceNumber);
    if (invoiceNumber == null) {
      return false;
    }
    return repository.countCurrentByInvoiceNumber(invoiceNumber) > 0
        || lineRepository.countCurrentByInvoiceNumber(invoiceNumber) > 0;
  }

  public Optional<String> invoiceNumberForPdfFilename(String pdfFilename) {
    if (pdfFilename == null) {
      return Optional.empty();
    }
    return repository.currentInvoiceNumberByPdfFilename(pdfFilename);
  }

  public Optional<String> currentPdfFilenameForInvoiceNumber(String invoiceNumber) {
    requireUnambiguousNumber(invoiceNumber);
    if (invoiceNumber == null) {
      return Optional.empty();
    }
    return repository.currentPdfFilenamesByInvoiceNumber(invoiceNumber).stream()
        .filter(Objects::nonNull)
        .findFirst();
  }

  public Optional<BigDecimal> amountExTaxForInvoiceNumber(String invoiceNumber) {
    requireUnambiguousNumber(invoiceNumber);
    if (invoiceNumber == null) {
      return Optional.empty();
    }
    return repository.currentAmountsExTaxByInvoiceNumber(invoiceNumber).stream()
        .filter(Objects::nonNull)
        .findFirst();
  }

  public Map<String, String> currentSupplierNames() {
    Map<String, String> out = new LinkedHashMap<>();
    for (CanonicalInvoice invoice : repository.findAllCurrent()) {
      if (out.containsKey(invoice.invoiceNumber()))
        throw new IllegalArgumentException(
            "Ambiguous invoice number: supplier-qualified reporting required");
      out.put(invoice.invoiceNumber(), invoice.supplierName());
    }
    return out;
  }

  public Optional<UUID> invoiceLogicalIdForInvoiceNumber(String invoiceNumber) {
    requireUnambiguousNumber(invoiceNumber);
    if (invoiceNumber == null) {
      return Optional.empty();
    }
    return repository.currentLogicalIdsByInvoiceNumber(invoiceNumber).stream().findFirst();
  }

  public Optional<UUID> unambiguousInvoiceLogicalIdForInvoiceNumber(String invoiceNumber) {
    if (invoiceNumber == null) {
      return Optional.empty();
    }
    List<UUID> ids =
        repository.currentLogicalIdsByInvoiceNumber(invoiceNumber).stream().distinct().toList();
    return ids.size() == 1 ? Optional.of(ids.get(0)) : Optional.empty();
  }

  public List<InvoiceMetadataView> currentInvoices() {
    return repository.findAllCurrent().stream().map(CanonicalInvoiceQuery::toView).toList();
  }

  public Optional<InvoiceMetadataView> currentInvoice(UUID id) {
    return repository.currentByLogicalId(id).map(CanonicalInvoiceQuery::toView);
  }

  public Optional<InvoiceMetadataView> uniqueCurrentInvoiceForPdfFilename(String filename) {
    if (filename == null) {
      return Optional.empty();
    }
    List<CanonicalInvoice> matches = repository.currentByPdfFilename(filename);
    return matches.stream().map(CanonicalInvoice::logicalEntityId).distinct().count() == 1
        ? Optional.of(toView(matches.getFirst()))
        : Optional.empty();
  }

  public boolean hasUniqueCurrentPdfFilename(String filename) {
    return filename != null && repository.currentInvoiceCountForPdfFilename(filename) == 1;
  }

  public boolean hasUnqualifiedHistory(String number) {
    return repository.allLogicalIdsByInvoiceNumber(number).stream().distinct().count() != 1;
  }

  private static InvoiceMetadataView toView(CanonicalInvoice i) {
    return new InvoiceMetadataView(
        i.supplierName(),
        i.invoiceNumber(),
        i.invoiceDate(),
        i.dueDate(),
        i.totalAmount(),
        i.purchaseNumber(),
        i.pdfFilename(),
        i.amountExTax(),
        i.gstAmount(),
        i.freightAmount(),
        i.logicalEntityId(),
        i.supplierLogicalId());
  }
}
