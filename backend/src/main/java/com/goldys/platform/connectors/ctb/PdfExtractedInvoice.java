package com.goldys.platform.connectors.ctb;

import java.util.List;

public record PdfExtractedInvoice(
    String invoiceNumber,
    List<PdfExtractedLine> lines,
    String extractionError,
    List<String> annotations) {

  public PdfExtractedInvoice(
      String invoiceNumber, List<PdfExtractedLine> lines, String extractionError) {
    this(invoiceNumber, lines, extractionError, List.of());
  }

  public PdfExtractedInvoice(String invoiceNumber, List<PdfExtractedLine> lines) {
    this(invoiceNumber, lines, null, List.of());
  }
}
