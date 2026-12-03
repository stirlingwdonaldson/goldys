package com.goldys.platform.connectors.ctb;

import com.goldys.platform.canonical.*;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;

final class CtbInvoiceInputs {
  private CtbInvoiceInputs() {}

  static InvoiceInput header(CtInvoice invoice, UUID rawId) {
    return new InvoiceInput(
        "CTB",
        invoice.invoiceNumber(),
        invoice.supplierName(),
        invoice.supplierCode(),
        invoice.invoiceDate(),
        invoice.dueDate(),
        invoice.incTaxAmount(),
        invoice.purchaseNumber(),
        null,
        null,
        invoice.amountExTax(),
        invoice.gstAmount(),
        invoice.freightAmount(),
        null,
        firstPdfFilename(invoice),
        rawId);
  }

  static List<InvoiceLineInput> lines(CtInvoice invoice, UUID rawId) {
    List<InvoiceLineInput> inputs = new java.util.ArrayList<>();

    Map<String, Integer> signatureCounts = new HashMap<>();
    for (CtInvoiceLine line : invoice.lines()) {
      String productNameKey = ProductNameKey.normalize(line.description());
      String stockCode = line.stockCode();
      BigDecimal quantity = quantity(line.rawQuantity());
      BigDecimal unitCost = line.unitCostExTax();
      BigDecimal lineTotal = line.lineTotalExTax();

      String signature = lineSignature(stockCode, productNameKey, quantity, unitCost, lineTotal);
      int occurrence = signatureCounts.merge(signature, 1, Integer::sum);
      String lineRef = signature + (occurrence > 1 ? "#" + occurrence : "");

      inputs.add(
          new InvoiceLineInput(
              "CTB",
              lineRef,
              invoice.invoiceNumber(),
              null,
              invoice.invoiceDate(),
              productNameKey,
              stockCode,
              quantity,
              unitCost,
              lineTotal,
              null,
              null,
              null,
              null,
              null,
              rawId,
              "CSV"));
    }

    return List.copyOf(inputs);
  }

  private static String lineSignature(
      String stockCode,
      String productNameKey,
      BigDecimal quantity,
      BigDecimal unitCost,
      BigDecimal lineTotal) {
    String code = stockCode == null ? "" : stockCode.trim();
    String name = productNameKey == null ? "" : productNameKey;
    String q = quantity == null ? "" : quantity.stripTrailingZeros().toPlainString();
    String cost = unitCost == null ? "" : unitCost.stripTrailingZeros().toPlainString();
    String total = lineTotal == null ? "" : lineTotal.stripTrailingZeros().toPlainString();
    return sha256Hex(
        (code + "|" + name + "|" + q + "|" + cost + "|" + total).getBytes(StandardCharsets.UTF_8));
  }

  private static String firstPdfFilename(CtInvoice invoice) {
    return invoice.pdfFilenames().isEmpty() ? null : invoice.pdfFilenames().get(0);
  }

  private static BigDecimal quantity(String rawQuantity) {
    if (rawQuantity == null || rawQuantity.isBlank()) return null;
    try {
      return new BigDecimal(rawQuantity.trim().split("\\s+", 2)[0]);
    } catch (NumberFormatException e) {
      return null;
    }
  }

  private static String sha256Hex(byte[] bytes) {
    try {
      return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException("SHA-256 unavailable", e);
    }
  }
}
