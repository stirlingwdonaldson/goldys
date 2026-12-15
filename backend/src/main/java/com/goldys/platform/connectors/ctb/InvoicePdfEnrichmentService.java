package com.goldys.platform.connectors.ctb;

import com.goldys.platform.canonical.CanonicalInvoiceLineEnrichment;
import com.goldys.platform.canonical.CanonicalInvoiceQuery;
import com.goldys.platform.canonical.EnrichmentResult;
import com.goldys.platform.canonical.InvoiceMetadataView;
import com.goldys.platform.canonical.InvoiceNoteService;
import com.goldys.platform.canonical.InvoicePdfLinkService;
import com.goldys.platform.canonical.InvoicePdfLinkSource;
import com.goldys.platform.ingestion.port.DocumentTextExtractor;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class InvoicePdfEnrichmentService {
  private static final Logger log = LoggerFactory.getLogger(InvoicePdfEnrichmentService.class);

  private final DocumentTextExtractor extractor;
  private final InvoicePdfExtractor parser;
  private final CanonicalInvoiceLineEnrichment enrichment;
  private final CanonicalInvoiceQuery invoiceQuery;
  private final InvoiceIngestFlagService flags;
  private final InvoiceGapRecoveryService gapRecovery;
  private final InvoicePdfLinkService pdfLinkService;
  private final InvoiceNoteService noteService;
  private final boolean gapRecoveryEnabled;

  public InvoicePdfEnrichmentService(
      DocumentTextExtractor extractor,
      InvoicePdfExtractor parser,
      CanonicalInvoiceLineEnrichment enrichment,
      CanonicalInvoiceQuery invoiceQuery,
      InvoiceIngestFlagService flags,
      InvoiceGapRecoveryService gapRecovery,
      InvoicePdfLinkService pdfLinkService,
      InvoiceNoteService noteService,
      @Value("${app.ctb-invoice-gap-recovery:false}") boolean gapRecoveryEnabled) {
    this.extractor = extractor;
    this.parser = parser;
    this.enrichment = enrichment;
    this.invoiceQuery = invoiceQuery;
    this.flags = flags;
    this.gapRecovery = gapRecovery;
    this.pdfLinkService = pdfLinkService;
    this.noteService = noteService;
    this.gapRecoveryEnabled = gapRecoveryEnabled;
  }

  public boolean enrich(byte[] pdf, String pdfFilename, UUID pdfRawRecordId) {
    if (pdfFilename == null) {
      pdfFilename = pdfLinkService.filenameForRaw(pdfRawRecordId).orElse(null);
    }
    String text = extractor.extractText(pdf, "application/pdf");
    PdfExtractedInvoice parsed = parser.extract(text);
    return enrichExtracted(pdf, pdfFilename, pdfRawRecordId, parsed, text);
  }

  boolean enrichExtracted(
      byte[] pdf,
      String pdfFilename,
      UUID pdfRawRecordId,
      PdfExtractedInvoice parsed,
      String text) {
    String invoiceNumber =
        invoiceQuery.invoiceNumberForPdfFilename(pdfFilename).orElse(parsed.invoiceNumber());
    if (invoiceQuery.hasAmbiguousInvoiceNumber(invoiceNumber)) {
      Optional<InvoiceMetadataView> namedInvoice =
          invoiceQuery.uniqueCurrentInvoiceForPdfFilename(pdfFilename);
      if (namedInvoice.isPresent()) {
        return enrichNamedInvoice(namedInvoice.get(), pdfFilename, pdfRawRecordId, parsed, text);
      }
      flags.flag(
          InvoiceIngestFlagType.AMBIGUOUS_PDF,
          invoiceNumber,
          pdfFilename,
          null,
          "Supplier-qualified invoice identity required; no enrichment or recovery applied");
      return false;
    }
    String flagFilename =
        pdfFilename != null
            ? pdfFilename
            : invoiceQuery.currentPdfFilenameForInvoiceNumber(invoiceNumber).orElse(null);
    boolean known = invoiceQuery.isKnownInvoice(invoiceNumber);
    if (known) {
      pdfLinkService.link(
          invoiceNumber, pdfRawRecordId, pdfFilename, InvoicePdfLinkSource.ENRICHMENT);
      recordAnnotations(invoiceNumber, parsed);
    }
    if (flagUnusableExtraction(invoiceNumber, flagFilename, parsed, text)) {
      return false;
    }
    if (!known) {
      flagUnresolvedInvoice(parsed.invoiceNumber(), pdfFilename);
      return false;
    }
    Set<Integer> unmatchedIndexes = new HashSet<>();
    for (int i = 0; i < parsed.lines().size(); i++) {
      PdfExtractedLine line = parsed.lines().get(i);
      EnrichmentResult result =
          enrichment.enrich(
              invoiceNumber,
              line.stockCode(),
              line.description(),
              line.uom(),
              line.unitQuantity(),
              line.packSize(),
              line.wetAmount(),
              line.quantity(),
              line.amountExTax(),
              line.amountIncTax(),
              line.gstAmount(),
              line.taxRate(),
              line.incGst());
      if (result == EnrichmentResult.NO_MATCH) {
        unmatchedIndexes.add(i);
      }
      flagPdfOnlyLine(result, invoiceNumber, flagFilename, line);
    }
    if (gapRecoveryEnabled) {
      gapRecovery.recover(
          invoiceNumber, flagFilename, pdf, pdfRawRecordId, parsed.lines(), unmatchedIndexes);
    }
    flags.resolveExtractionFailures(invoiceNumber, flagFilename);
    return true;
  }

  boolean enrichSelectedInvoice(
      UUID invoiceId,
      String pdfFilename,
      UUID pdfRawRecordId,
      PdfExtractedInvoice parsed,
      String text) {
    var invoice =
        invoiceQuery
            .currentInvoice(invoiceId)
            .orElseThrow(() -> new IllegalArgumentException("Invoice is no longer current"));
    if (pdfFilename == null || !pdfFilename.equals(invoice.pdfFilename()))
      throw new IllegalArgumentException(
          "The invoice now names a different PDF; inspect current evidence before retrying");
    return enrichNamedInvoice(invoice, pdfFilename, pdfRawRecordId, parsed, text);
  }

  private boolean enrichNamedInvoice(
      InvoiceMetadataView invoice,
      String pdfFilename,
      UUID pdfRawRecordId,
      PdfExtractedInvoice parsed,
      String text) {
    String invoiceNumber = invoice.invoiceNumber();
    pdfLinkService.linkToInvoice(
        invoice.invoiceId(),
        invoiceNumber,
        pdfRawRecordId,
        pdfFilename,
        InvoicePdfLinkSource.ENRICHMENT);
    if (flagUnusableExtraction(invoiceNumber, pdfFilename, parsed, text)) {
      return false;
    }
    for (PdfExtractedLine line : parsed.lines()) {
      EnrichmentResult result =
          enrichment.enrichForInvoice(
              invoice.invoiceId(),
              line.stockCode(),
              line.description(),
              line.uom(),
              line.unitQuantity(),
              line.packSize(),
              line.wetAmount(),
              line.quantity(),
              line.amountExTax(),
              line.amountIncTax(),
              line.gstAmount(),
              line.taxRate(),
              line.incGst());
      flagPdfOnlyLine(result, invoiceNumber, pdfFilename, line);
    }
    flags.resolveExtractionFailures(invoiceNumber, pdfFilename);
    return true;
  }

  private boolean flagUnusableExtraction(
      String invoiceNumber, String flagFilename, PdfExtractedInvoice parsed, String text) {
    if (parsed.extractionError() != null) {
      flags.flag(
          InvoiceIngestFlagType.LLM_EXTRACTION_FAILED,
          invoiceNumber,
          flagFilename,
          null,
          parsed.extractionError());
      return true;
    }
    if (parsed.lines().isEmpty()) {
      flags.flag(
          InvoiceIngestFlagType.PDF_UNPARSEABLE,
          invoiceNumber,
          flagFilename,
          null,
          (text == null || text.isBlank()) ? "no extractable text" : "no lines parsed");
      return true;
    }
    return false;
  }

  private void flagPdfOnlyLine(
      EnrichmentResult result, String invoiceNumber, String flagFilename, PdfExtractedLine line) {
    if (result == EnrichmentResult.NO_MATCH || result == EnrichmentResult.AMBIGUOUS) {
      flags.flag(
          InvoiceIngestFlagType.PDF_ONLY_LINE,
          invoiceNumber,
          flagFilename,
          line.stockCode(),
          line.description());
    }
  }

  private void recordAnnotations(String invoiceNumber, PdfExtractedInvoice parsed) {
    List<String> annotations = parsed.annotations() == null ? List.of() : parsed.annotations();
    if (annotations.isEmpty()) {
      return;
    }
    noteService.record(invoiceNumber, String.join(" | ", annotations));
  }

  private void flagUnresolvedInvoice(String parsedInvoiceNumber, String pdfFilename) {
    if (pdfFilename == null) {
      log.info(
          "Replayed invoice PDF did not resolve to a known invoice (parsed number: {}); skipped",
          parsedInvoiceNumber);
      return;
    }
    flags.flag(
        InvoiceIngestFlagType.AMBIGUOUS_PDF,
        parsedInvoiceNumber,
        pdfFilename,
        null,
        "PDF not linked to any invoice in the CTB export (PDF invoice number: "
            + (parsedInvoiceNumber == null ? "unreadable" : parsedInvoiceNumber)
            + ")");
  }
}
