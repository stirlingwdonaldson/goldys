package com.goldys.platform.connectors.ctb;

import com.goldys.platform.canonical.CanonicalInventoryQuery;
import com.goldys.platform.canonical.CanonicalInvoiceLineIngest;
import com.goldys.platform.canonical.CanonicalInvoiceQuery;
import com.goldys.platform.canonical.InvoiceExportReconciler;
import com.goldys.platform.canonical.InvoiceExportReconciler.Outcome;
import com.goldys.platform.canonical.InvoiceLineInput;
import com.goldys.platform.canonical.InvoiceMetadataView;
import com.goldys.platform.canonical.ProductNameKey;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class InvoiceGapRecoveryService {

  private static final BigDecimal TOLERANCE = new BigDecimal("0.02");

  private final CanonicalInvoiceQuery invoiceQuery;
  private final CanonicalInventoryQuery inventoryQuery;
  private final CanonicalInvoiceLineIngest lineIngest;
  private final InvoiceIngestFlagService flags;

  public InvoiceGapRecoveryService(
      CanonicalInvoiceQuery invoiceQuery,
      CanonicalInventoryQuery inventoryQuery,
      CanonicalInvoiceLineIngest lineIngest,
      InvoiceIngestFlagService flags) {
    this.invoiceQuery = invoiceQuery;
    this.inventoryQuery = inventoryQuery;
    this.lineIngest = lineIngest;
    this.flags = flags;
  }

  public void recover(
      String invoiceNumber,
      String pdfFilename,
      byte[] pdf,
      UUID pdfRawRecordId,
      List<PdfExtractedLine> pdfLines,
      Set<Integer> unmatchedIndexes) {
    if (flags.hasUnverifiedAmountBasis(invoiceNumber)) return;
    BigDecimal header = invoiceQuery.amountExTaxForInvoiceNumber(invoiceNumber).orElse(null);
    if (header == null) {
      flags.flag(
          InvoiceIngestFlagType.INVOICE_EXPORT_INCOMPLETE,
          invoiceNumber,
          pdfFilename,
          null,
          "no header total; cannot reconcile");
      return;
    }

    BigDecimal csvSum = inventoryQuery.currentCsvLineTotalForInvoice(invoiceNumber);
    BigDecimal pdfSum =
        pdfLines.stream()
            .map(PdfExtractedLine::amountExTax)
            .filter(Objects::nonNull)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

    Outcome outcome = InvoiceExportReconciler.classify(header, csvSum, pdfSum, TOLERANCE);
    switch (outcome) {
      case CSV_COMPLETE -> {}
      case PDF_COMPLETE_CSV_SHORT ->
          recordGapLines(
              invoiceNumber,
              pdfFilename,
              pdf,
              pdfRawRecordId,
              pdfLines,
              unmatchedIndexes,
              header.subtract(csvSum));
      case UNRESOLVED, NO_HEADER ->
          flags.flag(
              InvoiceIngestFlagType.INVOICE_EXPORT_INCOMPLETE,
              invoiceNumber,
              pdfFilename,
              null,
              "csv short by "
                  + header.subtract(csvSum)
                  + "; pdf sum "
                  + pdfSum
                  + " does not reconcile");
    }
  }

  private void recordGapLines(
      String invoiceNumber,
      String pdfFilename,
      byte[] pdf,
      UUID pdfRawRecordId,
      List<PdfExtractedLine> pdfLines,
      Set<Integer> unmatchedIndexes,
      BigDecimal gap) {
    BigDecimal unmatchedSum =
        unmatchedIndexes.stream()
            .map(pdfLines::get)
            .map(PdfExtractedLine::amountExTax)
            .filter(Objects::nonNull)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    if (unmatchedSum.subtract(gap).compareTo(TOLERANCE) > 0) {
      flags.flag(
          InvoiceIngestFlagType.INVOICE_EXPORT_INCOMPLETE,
          invoiceNumber,
          pdfFilename,
          null,
          "pdf-only lines sum " + unmatchedSum + " exceeds the " + gap + " shortfall");
      return;
    }

    LocalDate invoiceDate = resolveInvoiceDate(invoiceNumber);
    if (invoiceDate == null) {
      flags.flag(
          InvoiceIngestFlagType.INVOICE_EXPORT_INCOMPLETE,
          invoiceNumber,
          pdfFilename,
          null,
          "cannot resolve invoice date");
      return;
    }

    String pdfSha256 = sha256Hex(pdf);
    UUID invoiceLogicalId =
        invoiceQuery.invoiceLogicalIdForInvoiceNumber(invoiceNumber).orElse(null);
    for (int index : unmatchedIndexes) {
      PdfExtractedLine line = pdfLines.get(index);
      BigDecimal amount = line.amountExTax();
      if (amount == null) {
        continue;
      }
      BigDecimal quantity = line.quantity() == null ? BigDecimal.ONE : line.quantity();
      lineIngest.record(
          new InvoiceLineInput(
              "CTB",
              invoiceNumber + ":pdf:" + pdfSha256 + ":" + index,
              invoiceNumber,
              invoiceLogicalId,
              invoiceDate,
              ProductNameKey.normalize(line.description()),
              line.stockCode(),
              quantity,
              unitCostFor(amount, line.quantity()),
              amount,
              null,
              line.uom(),
              line.unitQuantity(),
              line.packSize(),
              line.wetAmount(),
              pdfRawRecordId,
              "PDF"));
    }
  }

  private LocalDate resolveInvoiceDate(String invoiceNumber) {
    return invoiceQuery.currentInvoices().stream()
        .filter(view -> invoiceNumber.equals(view.invoiceNumber()))
        .map(InvoiceMetadataView::invoiceDate)
        .findFirst()
        .orElse(null);
  }

  private static BigDecimal unitCostFor(BigDecimal amount, BigDecimal quantity) {
    if (quantity == null || quantity.compareTo(BigDecimal.ZERO) == 0) {
      return BigDecimal.ZERO;
    }
    return amount.divide(quantity, 4, RoundingMode.HALF_UP);
  }

  private static String sha256Hex(byte[] bytes) {
    try {
      return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException("SHA-256 unavailable", e);
    }
  }
}
