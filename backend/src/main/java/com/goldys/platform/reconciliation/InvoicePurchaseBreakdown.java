package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.EnrichedInvoiceLine;
import com.goldys.platform.canonical.InvoiceMetadataView;
import com.goldys.platform.semantic.SupplierCogs;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

/** Shares the line-only amount basis; header evidence never fills missing purchase lines. */
final class InvoicePurchaseBreakdown {
  private InvoicePurchaseBreakdown() {}

  static List<SupplierCogs> summarize(
      List<InvoiceMetadataView> headers,
      List<EnrichedInvoiceLine> lines,
      LocalDate from,
      LocalDate to) {
    Map<UUID, InvoiceMetadataView> byInvoice = new HashMap<>();
    Map<UUID, Bucket> buckets = new LinkedHashMap<>();
    Set<UUID> withLines = new HashSet<>();
    for (InvoiceMetadataView header : headers) {
      if (header.invoiceId() != null) byInvoice.put(header.invoiceId(), header);
      if (inRange(header.invoiceDate(), from, to)) {
        Bucket b =
            buckets.computeIfAbsent(
                header.supplierId(),
                key -> new Bucket(key == null ? "Unknown" : header.supplierName()));
        b.invoices++;
      }
    }
    for (EnrichedInvoiceLine line : lines) {
      if (!inRange(line.invoiceDate(), from, to)) continue;
      InvoiceMetadataView header = byInvoice.get(line.invoiceId());
      UUID supplier = header == null ? null : header.supplierId();
      Bucket b =
          buckets.computeIfAbsent(
              supplier, key -> new Bucket(key == null ? "Unknown" : header.supplierName()));
      if (line.invoiceId() != null) withLines.add(line.invoiceId());
      b.total = add(b.total, line.lineTotal());
      if (line.lineTotal() == null) b.missingAmounts++;
      b.wet = add(b.wet, line.wetAmount());
      String applicability = wetApplicability(line);
      b.wetLineCount++;
      if ("APPLICABLE".equals(applicability)) b.applicable++;
      // shortcut: first 50 source lines per supplier; use the invoice browser for remaining
      // evidence.
      if (b.wetLines.size() < 50)
        b.wetLines.add(
            new SupplierCogs.WetLine(
                line.invoiceId(),
                line.invoiceNumber(),
                line.productNameKey(),
                applicability,
                line.wetAmount()));
      if (line.wetAmount() == null && "APPLICABLE".equals(applicability)) b.missingWet++;
      if ("UNKNOWN".equals(applicability)) b.unknownApplicability++;
    }
    for (InvoiceMetadataView header : headers) {
      if (inRange(header.invoiceDate(), from, to) && !withLines.contains(header.invoiceId()))
        buckets.get(header.supplierId()).missingLines++;
    }
    List<SupplierCogs> result = new ArrayList<>();
    buckets.forEach(
        (id, b) -> {
          List<String> notices = new ArrayList<>();
          notices.add(
              "Known ex-tax invoice-line purchases; external source coverage is unverified");
          notices.add(
              "Source line amounts may precede discounts; final purchase costs are unverified");
          if (b.missingLines > 0)
            notices.add(
                "Incomplete: "
                    + b.missingLines
                    + " invoices have no lines in this period; header totals are shown separately");
          if (b.missingAmounts > 0)
            notices.add(
                "Incomplete: " + b.missingAmounts + " purchase lines have no recorded amount");
          if (b.missingWet > 0)
            notices.add(
                "WET incomplete: applicable purchase lines lack a recorded amount. Inspect supplier purchase details.");
          if (b.unknownApplicability > 0)
            notices.add(
                "Purchase tax applicability is unverified for unclassified lines. Inspect supplier purchase details; no missing tax amount is inferred.");
          if (id == null)
            notices.add(
                "Incomplete: supplier relationship unresolved; no number-only attribution applied");
          result.add(
              new SupplierCogs(
                  b.name,
                  b.total,
                  b.wet,
                  id,
                  b.invoices,
                  b.missingLines,
                  List.copyOf(notices),
                  List.copyOf(b.wetLines),
                  b.wetLineCount,
                  b.applicable > 0
                      ? "APPLICABLE"
                      : b.unknownApplicability > 0 || b.wetLineCount == 0
                          ? "UNKNOWN"
                          : "NOT_APPLICABLE"));
        });
    result.sort(
        Comparator.comparing(
            SupplierCogs::lineTotal, Comparator.nullsLast(Comparator.reverseOrder())));
    return result;
  }

  /** No product-name or supplier-name inference. Unrecognized source categories remain unknown. */
  static String wetApplicability(EnrichedInvoiceLine line) {
    // An observed charge is retained even if the source category is absent or contradictory.
    if (line.wetAmount() != null && line.wetAmount().signum() != 0) return "APPLICABLE";
    String category =
        line.category() == null ? "" : line.category().strip().toUpperCase(Locale.ROOT);
    return switch (category) {
      case "WINE", "RED WINE", "WHITE WINE", "SPARKLING WINE", "ROSE WINE" -> "APPLICABLE";
      case "BEER", "SPIRITS", "FOOD", "CLEANING", "NON-ALCOHOLIC" -> "NOT_APPLICABLE";
      default -> "UNKNOWN";
    };
  }

  private static BigDecimal add(BigDecimal a, BigDecimal b) {
    return b == null ? a : a == null ? b : a.add(b);
  }

  private static boolean inRange(LocalDate date, LocalDate from, LocalDate to) {
    return date != null && !date.isBefore(from) && !date.isAfter(to);
  }

  private static final class Bucket {
    final String name;
    int invoices,
        missingLines,
        missingAmounts,
        missingWet,
        unknownApplicability,
        applicable,
        wetLineCount;
    final List<SupplierCogs.WetLine> wetLines = new ArrayList<>();
    BigDecimal total, wet;

    Bucket(String name) {
      this.name = name;
    }
  }
}
