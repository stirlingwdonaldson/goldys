package com.goldys.platform.canonical;

import java.math.BigDecimal;

public final class InvoiceExportReconciler {

  public enum Outcome {
    NO_HEADER,
    CSV_COMPLETE,
    PDF_COMPLETE_CSV_SHORT,
    UNRESOLVED
  }

  private InvoiceExportReconciler() {}

  public static Outcome classify(
      BigDecimal headerExTax, BigDecimal csvLineSum, BigDecimal pdfLineSum, BigDecimal tolerance) {
    if (headerExTax == null) {
      return Outcome.NO_HEADER;
    }
    if (withinTolerance(csvLineSum, headerExTax, tolerance)) {
      return Outcome.CSV_COMPLETE;
    }
    if (pdfLineSum != null && withinTolerance(pdfLineSum, headerExTax, tolerance)) {
      return Outcome.PDF_COMPLETE_CSV_SHORT;
    }
    return Outcome.UNRESOLVED;
  }

  private static boolean withinTolerance(
      BigDecimal actual, BigDecimal expected, BigDecimal tolerance) {
    return actual.subtract(expected).abs().compareTo(tolerance) <= 0;
  }
}
