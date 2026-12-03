package com.goldys.platform.connectors.ctb;

import java.math.BigDecimal;
import java.util.regex.Pattern;

final class InvoicePdfSanitizer {

  private static final Pattern LEADING_LABEL =
      Pattern.compile(
          "^(?:tax\\s+)?invoice\\s*(?:number|no\\.?|#)?\\s*[:#]?\\s*", Pattern.CASE_INSENSITIVE);

  private static final Pattern HAS_DIGIT = Pattern.compile("\\d");

  private static final Pattern PARENTHESISED = Pattern.compile("^\\(.*\\)$");

  private static final Pattern NOTE_MARKER =
      Pattern.compile("^(?:comments?|notes?)\\s*:?$", Pattern.CASE_INSENSITIVE);

  private InvoicePdfSanitizer() {}

  static String invoiceNumber(String raw) {
    if (raw == null) {
      return null;
    }
    String value = LEADING_LABEL.matcher(raw.trim()).replaceFirst("").trim();
    if (value.isEmpty() || !HAS_DIGIT.matcher(value).find()) {
      return null;
    }
    return value;
  }

  static boolean isAnnotation(PdfExtractedLine line) {
    if (!isBlank(line.stockCode()) || hasAmount(line.amountExTax())) {
      return false;
    }
    if (isAnnotationText(line.stockCode(), line.description())) {
      return true;
    }
    return line.quantity() == null && isBlank(line.uom());
  }

  static boolean isAnnotationText(String stockCode, String description) {
    if (!isBlank(stockCode)) {
      return false;
    }
    if (isBlank(description)) {
      return true;
    }
    String d = description.trim();
    return PARENTHESISED.matcher(d).matches() || NOTE_MARKER.matcher(d).matches();
  }

  private static boolean hasAmount(BigDecimal amount) {
    return amount != null && amount.signum() != 0;
  }

  private static boolean isBlank(String s) {
    return s == null || s.isBlank();
  }
}
