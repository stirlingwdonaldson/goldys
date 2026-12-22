package com.goldys.platform.connectors.ctb;

import com.goldys.platform.canonical.CanonicalInventoryQuery;
import com.goldys.platform.canonical.CanonicalInvoiceIngest;
import com.goldys.platform.canonical.CanonicalInvoiceLineIngest;
import com.goldys.platform.canonical.CanonicalInvoiceQuery;
import com.goldys.platform.canonical.GlCodeIngest;
import com.goldys.platform.canonical.InvoiceIdentity;
import com.goldys.platform.canonical.InvoiceRevisionWithheldException;
import com.goldys.platform.canonical.ProductNameKey;
import com.goldys.platform.canonical.StockItemIngest;
import com.goldys.platform.canonical.StockItemInput;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.IngestionStageKind;
import com.goldys.platform.ingestion.IngestionStageOutcome;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class CtInvoiceCsvIngestService {
  private static final BigDecimal TOLERANCE = new BigDecimal("0.02");

  @org.springframework.beans.factory.annotation.Value(
      "${app.ctb-invoice-csv.complete-invoice-snapshots:false}")
  private boolean completeInvoiceSnapshots;

  private final IngestionService ingestion;
  private final CtInvoiceCsvParser parser;
  private final CanonicalInvoiceIngest canonical;
  private final CanonicalInvoiceLineIngest lineCanonical;
  private final StockItemIngest stockItems;
  private final InvoiceIngestFlagService flags;
  private final CanonicalInvoiceQuery invoiceQuery;
  private final CanonicalInventoryQuery inventoryQuery;
  private final GlCodeIngest glCodes;

  public CtInvoiceCsvIngestService(
      IngestionService ingestion,
      CtInvoiceCsvParser parser,
      CanonicalInvoiceIngest canonical,
      CanonicalInvoiceLineIngest lineCanonical,
      StockItemIngest stockItems,
      InvoiceIngestFlagService flags,
      CanonicalInvoiceQuery invoiceQuery,
      CanonicalInventoryQuery inventoryQuery,
      GlCodeIngest glCodes) {
    this.ingestion = ingestion;
    this.parser = parser;
    this.canonical = canonical;
    this.lineCanonical = lineCanonical;
    this.stockItems = stockItems;
    this.flags = flags;
    this.invoiceQuery = invoiceQuery;
    this.inventoryQuery = inventoryQuery;
    this.glCodes = glCodes;
  }

  public void ingest(byte[] csv) {
    ingest(csv, null);
  }

  public void ingest(byte[] csv, String deliveryRef) {
    UUID rawId =
        deliveryRef == null
            ? ingestion.ingestPush(
                "CTB",
                "ctb-invoices",
                FetchMethod.FILE_EXPORT,
                "text/csv",
                csv,
                StandardCharsets.UTF_8.name(),
                "ctb-invoices")
            : ingestion.ingestPush(
                "CTB",
                "ctb-invoices",
                FetchMethod.FILE_EXPORT,
                "text/csv",
                csv,
                StandardCharsets.UTF_8.name(),
                "ctb-invoices",
                deliveryRef);

    ProcessingResult result = processRetained(csv, rawId);
    if (!result.holds().isEmpty())
      throw new ConnectorFetchException(
          "INVOICE_REVISION_WITHHELD",
          result.holds().size()
              + " of "
              + (result.acceptedInvoices() + result.holds().size())
              + " invoices withheld: identity or revision requires review;"
              + " unaffected invoices processed, retained export requires review");
  }

  public ProcessingResult processRetained(byte[] csv, UUID rawId) {
    return processRetained(csv, rawId, hold -> {});
  }

  public ProcessingResult processRetained(
      byte[] csv, UUID rawId, java.util.function.Consumer<OccurrenceHold> recordHold) {
    ingestion.requireRetainedPayload(rawId, csv);
    List<CtInvoice> invoices;
    try {
      ParseResult result = parser.parse(csv);
      invoices = result.invoices();
      if (!result.unknownColumns().isEmpty()) {
        flags.flag(
            InvoiceIngestFlagType.SCHEMA_DRIFT,
            null,
            null,
            null,
            "unknown columns: " + String.join(", ", result.unknownColumns()));
      }
    } catch (RuntimeException e) {
      ingestion.recordStage(rawId, IngestionStageKind.PARSED, IngestionStageOutcome.FAILED);
      throw e;
    }
    ingestion.recordStage(
        rawId,
        IngestionStageKind.PARSED,
        invoices.isEmpty() ? IngestionStageOutcome.EMPTY : IngestionStageOutcome.SUCCESS);

    return canonicalizeInvoices(invoices, rawId, recordHold);
  }

  private ProcessingResult canonicalizeInvoices(
      List<CtInvoice> invoices,
      UUID rawId,
      java.util.function.Consumer<OccurrenceHold> recordHold) {
    List<OccurrenceHold> holds = new ArrayList<>();
    int acceptedLines = 0;
    try {
      for (int index = 0; index < invoices.size(); index++) {
        CtInvoice invoice = invoices.get(index);
        InvoiceIdentity identity;
        try {
          identity = recordHeaderAndLines(invoice, rawId);
        } catch (InvoiceRevisionWithheldException
            | com.goldys.platform.canonical.InvoiceIdentityWithheldException e) {
          holds.add(
              new OccurrenceHold(
                  index + 1,
                  invoice.lines().size(),
                  e instanceof InvoiceRevisionWithheldException
                      ? "INVOICE_REVISION_WITHHELD"
                      : "INVOICE_IDENTITY_WITHHELD"));
          ingestion.recordQualification(
              rawId,
              e instanceof InvoiceRevisionWithheldException
                  ? "INVOICE_REVISION_WITHHELD"
                  : "INVOICE_IDENTITY_WITHHELD",
              "Invoice at export position "
                  + (index + 1)
                  + " of "
                  + invoices.size()
                  + " withheld. "
                  + e.getMessage()
                  + ". Other invoices continue; retained raw record: "
                  + rawId);
          recordHold.accept(holds.getLast());
          if (e instanceof com.goldys.platform.canonical.InvoicePlaceholderHeldException held)
            flags.flag(
                InvoiceIngestFlagType.INVOICE_HELD_FOR_REVIEW,
                invoice.invoiceNumber(),
                firstPdfFilename(invoice),
                null,
                invoice.supplierName() + ": " + held.reason());
          continue;
        }
        acceptedLines += invoice.lines().size();
        flagPdfAnomalies(invoice);

        for (CtInvoiceLine line : invoice.lines())
          recordStockItem(
              identity, line.stockCode(), ProductNameKey.normalize(line.description()), rawId);
        CtbGlCodes codes = new CtbGlCodes();
        codes.add(invoice, rawId);
        glCodes.recordAll(codes.inputs());
        boolean unverifiedBasis =
            invoice.lines().stream().anyMatch(CtInvoiceLine::hasUnverifiedAmountBasis);
        if (unverifiedBasis)
          flags.flag(
              InvoiceIngestFlagType.INVOICE_AMOUNT_BASIS_UNVERIFIED,
              invoice.invoiceNumber(),
              firstPdfFilename(invoice),
              null,
              "Source discount or line amount basis requires review; original amounts retained, no automatic balancing or PDF convergence");
        if (!unverifiedBasis && !flags.hasUnverifiedAmountBasis(invoice.invoiceNumber()))
          convergePdfLinesAfterCsvIngest(identity.logicalEntityId(), invoice.invoiceNumber());
      }
      if (!holds.isEmpty()) {
        int accepted = invoices.size() - holds.size();
        ingestion.recordStage(
            rawId,
            IngestionStageKind.CANONICALIZED,
            accepted == 0 ? IngestionStageOutcome.EMPTY : IngestionStageOutcome.SUCCESS);
        return new ProcessingResult(accepted, acceptedLines, holds);
      }
    } catch (RuntimeException e) {
      RuntimeException classified =
          holds.isEmpty()
              ? e
              : new com.goldys.platform.ingestion.PermanentOccurrenceHoldException(
                  holds.stream()
                      .map(
                          hold ->
                              new com.goldys.platform.ingestion.PermanentOccurrenceHoldException
                                  .Occurrence(
                                  hold.exportPosition(), hold.lineCount(), hold.failureType()))
                      .toList(),
                  e);
      try {
        ingestion.recordStage(
            rawId, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.FAILED);
      } catch (RuntimeException stageFailure) {
        classified.addSuppressed(stageFailure);
      }
      throw classified;
    }
    ingestion.recordStage(
        rawId,
        IngestionStageKind.CANONICALIZED,
        invoices.isEmpty() ? IngestionStageOutcome.EMPTY : IngestionStageOutcome.SUCCESS);
    return new ProcessingResult(invoices.size(), acceptedLines, List.of());
  }

  public record OccurrenceHold(int exportPosition, int lineCount, String failureType) {}

  public record ProcessingResult(
      int acceptedInvoices, int acceptedLines, List<OccurrenceHold> holds) {
    public ProcessingResult {
      holds = List.copyOf(holds);
    }
  }

  private InvoiceIdentity recordHeaderAndLines(CtInvoice invoice, UUID rawId) {
    return canonical.recordCsv(
        CtbInvoiceInputs.header(invoice, rawId),
        CtbInvoiceInputs.lines(invoice, rawId),
        completeInvoiceSnapshots);
  }

  private void recordStockItem(
      InvoiceIdentity identity, String stockCode, String productNameKey, UUID rawId) {
    if (stockCode == null || stockCode.isBlank()) {
      return;
    }
    stockItems.record(
        new StockItemInput(
            "CTB",
            identity.supplierSourceRef() + "::" + stockCode,
            identity.supplierLogicalId(),
            stockCode,
            productNameKey,
            null,
            rawId));
  }

  private static String firstPdfFilename(CtInvoice invoice) {
    return invoice.pdfFilenames().isEmpty() ? null : invoice.pdfFilenames().getFirst();
  }

  private void convergePdfLinesAfterCsvIngest(UUID invoiceId, String invoiceNumber) {
    BigDecimal header = invoiceQuery.amountExTaxForInvoiceId(invoiceId).orElse(null);
    if (header == null) {
      return;
    }
    BigDecimal csvSum = inventoryQuery.currentCsvLineTotalForInvoiceId(invoiceId);
    BigDecimal remaining = header.subtract(csvSum);
    if (remaining.compareTo(TOLERANCE) <= 0) {
      lineCanonical.supersedePdfOriginLines(invoiceId);
      return;
    }
    int pruned = lineCanonical.prunePdfOriginLines(invoiceId, remaining, TOLERANCE);
    if (pruned > 0) {
      flags.flag(
          InvoiceIngestFlagType.INVOICE_EXPORT_INCOMPLETE,
          invoiceNumber,
          null,
          null,
          "partial CSV catch-up: pruned "
              + pruned
              + " PDF-derived line(s); CSV still short by "
              + remaining);
    }
  }

  private void flagPdfAnomalies(CtInvoice invoice) {
    if (invoice.pdfFilenames().isEmpty()) {
      flags.flag(
          InvoiceIngestFlagType.MISSING_PDF,
          invoice.invoiceNumber(),
          null,
          null,
          "no PDF filename in CSV");
    } else if (invoice.pdfFilenames().size() > 1) {
      flags.flag(
          InvoiceIngestFlagType.AMBIGUOUS_PDF,
          invoice.invoiceNumber(),
          null,
          null,
          "multiple PDFs: " + String.join(", ", invoice.pdfFilenames()));
    }
  }
}
