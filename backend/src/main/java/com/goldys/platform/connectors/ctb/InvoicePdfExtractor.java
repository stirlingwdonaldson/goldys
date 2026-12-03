package com.goldys.platform.connectors.ctb;

public interface InvoicePdfExtractor {
  PdfExtractedInvoice extract(String text);
}
