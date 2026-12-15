package com.goldys.platform.connectors.ctb;

import com.goldys.platform.semantic.InvoiceIngestFlagView;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InvoiceIngestFlagService {

  private static final Clock CLOCK = Clock.systemUTC();

  private final InvoiceIngestFlagRepository repository;

  public InvoiceIngestFlagService(InvoiceIngestFlagRepository repository) {
    this.repository = repository;
  }

  @Transactional
  public void flag(
      InvoiceIngestFlagType type,
      String invoiceNumber,
      String pdfFilename,
      String stockCode,
      String detail) {
    if (repository.existsEquivalent(type, invoiceNumber, pdfFilename, detail)) {
      return;
    }
    repository.save(
        InvoiceIngestFlag.create(
            type, invoiceNumber, pdfFilename, stockCode, detail, Instant.now(CLOCK)));
  }

  @Transactional
  int retireDuplicatePdfOnlyLineFlags() {
    List<InvoiceIngestFlag> open =
        repository.findByFlagTypeAndResolvedAtIsNull(InvoiceIngestFlagType.PDF_ONLY_LINE);
    Map<LineKey, List<InvoiceIngestFlag>> groups = new HashMap<>();
    for (InvoiceIngestFlag flag : open) {
      groups
          .computeIfAbsent(
              new LineKey(flag.invoiceNumber(), flag.pdfFilename(), flag.detail()),
              k -> new ArrayList<>())
          .add(flag);
    }
    int retired = 0;
    for (List<InvoiceIngestFlag> group : groups.values()) {
      if (group.size() <= 1) {
        continue;
      }
      group.sort(Comparator.comparing(InvoiceIngestFlag::occurredAt).reversed());
      for (InvoiceIngestFlag flag : group.subList(1, group.size())) {
        flag.resolve(Instant.now(CLOCK));
        repository.save(flag);
        retired++;
      }
    }
    return retired;
  }

  public List<InvoiceIngestFlagView> listFlags() {
    return repository.findAllByOrderByOccurredAtDesc().stream()
        .map(InvoiceIngestFlagService::toView)
        .toList();
  }

  public List<InvoiceIngestFlagView> listOpenFlags() {
    return repository.findByResolvedAtIsNullOrderByOccurredAtDesc().stream()
        .map(InvoiceIngestFlagService::toView)
        .toList();
  }

  public List<OpenFlag> openPdfOnlyLineFlags() {
    return repository
        .findByFlagTypeAndResolvedAtIsNull(InvoiceIngestFlagType.PDF_ONLY_LINE)
        .stream()
        .map(f -> new OpenFlag(f.id(), f.invoiceNumber(), f.stockCode(), f.detail()))
        .toList();
  }

  public boolean hasUnverifiedAmountBasis(String invoiceNumber) {
    return repository.existsByFlagTypeAndInvoiceNumberAndResolvedAtIsNull(
        InvoiceIngestFlagType.INVOICE_AMOUNT_BASIS_UNVERIFIED, invoiceNumber);
  }

  @Transactional
  public void resolveExtractionFailures(String invoiceNumber, String pdfFilename) {
    if (invoiceNumber == null || pdfFilename == null) {
      return;
    }
    for (InvoiceIngestFlag flag :
        repository.findByInvoiceNumberAndPdfFilenameAndFlagTypeInAndResolvedAtIsNull(
            invoiceNumber,
            pdfFilename,
            List.of(
                InvoiceIngestFlagType.LLM_EXTRACTION_FAILED,
                InvoiceIngestFlagType.PDF_UNPARSEABLE,
                InvoiceIngestFlagType.AMBIGUOUS_PDF))) {
      flag.resolve(Instant.now(CLOCK));
      repository.save(flag);
    }
  }

  @Transactional
  public void resolve(UUID id) {
    repository
        .findById(id)
        .ifPresent(
            f -> {
              f.resolve(Instant.now(CLOCK));
              repository.save(f);
            });
  }

  static InvoiceIngestFlagView toView(InvoiceIngestFlag f) {
    return new InvoiceIngestFlagView(
        f.flagType().name(),
        f.invoiceNumber(),
        f.pdfFilename(),
        f.stockCode(),
        f.detail(),
        f.occurredAt(),
        f.id(),
        f.acceptedAt(),
        f.acceptedBy(),
        f.acceptanceReason());
  }

  public record OpenFlag(UUID id, String invoiceNumber, String stockCode, String detail) {}

  private record LineKey(String invoiceNumber, String pdfFilename, String detail) {}
}
