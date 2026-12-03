package com.goldys.platform.connectors.ctb;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(0)
public class InfinitiGroupInvoicePdfExtractor implements DeterministicPdfExtractor {

  private static final Pattern HEADER =
      Pattern.compile(
          "Product\\s+Code\\s+Product\\s+Description\\s+Unit\\s+QTY\\s+Sup\\s+B/O\\s+"
              + "Each\\s+Ex\\s+Total\\s+Ex\\s+Tax\\s+Total\\s+Inc");

  private static final Pattern INVOICE_NUMBER =
      Pattern.compile("Tax\\s+Invoice\\s+#\\s*([A-Za-z0-9-]+)");

  private static final Pattern ROW =
      Pattern.compile(
          "^(\\S+)\\s+(.+)\\s+(\\S+)\\s+(\\d+(?:\\.\\d+)?)\\s+(\\d+(?:\\.\\d+)?)\\s+"
              + "(\\d+(?:\\.\\d+)?)\\s+\\$([\\d,]+(?:\\.\\d+)?)\\s+\\$([\\d,]+(?:\\.\\d+)?)\\s+"
              + "\\$([\\d,]+(?:\\.\\d+)?)\\s+\\$([\\d,]+(?:\\.\\d+)?)$");

  @Override
  public PdfExtractedInvoice extract(String text) {
    String invoiceNumber = invoiceNumber(text);
    Matcher header = HEADER.matcher(text);
    if (!header.find()) {
      return new PdfExtractedInvoice(invoiceNumber, List.of());
    }
    List<PdfExtractedLine> lines = new ArrayList<>();
    for (String row : text.substring(header.end()).split("\\R")) {
      String trimmed = row.trim();
      if (trimmed.isEmpty()) {
        continue;
      }
      PdfExtractedLine line = mapRow(trimmed);
      if (line == null) {
        break;
      }
      lines.add(line);
    }
    return new PdfExtractedInvoice(invoiceNumber, lines);
  }

  private static PdfExtractedLine mapRow(String row) {
    Matcher m = ROW.matcher(row);
    if (!m.matches()) {
      return null;
    }
    BigDecimal quantity = number(m.group(4));
    BigDecimal amountExTax = money(m.group(8));
    if (quantity == null || amountExTax == null) {
      return null;
    }
    return new PdfExtractedLine(
        m.group(1).trim(),
        m.group(2).trim(),
        quantity,
        m.group(3).trim(),
        null,
        null,
        null,
        amountExTax,
        money(m.group(10)),
        money(m.group(9)),
        null,
        true);
  }

  private static BigDecimal number(String s) {
    try {
      return new BigDecimal(s.trim());
    } catch (NumberFormatException e) {
      return null;
    }
  }

  private static BigDecimal money(String s) {
    try {
      return new BigDecimal(s.replace(",", "").trim());
    } catch (NumberFormatException e) {
      return null;
    }
  }

  private static String invoiceNumber(String text) {
    Matcher m = INVOICE_NUMBER.matcher(text);
    return m.find() ? m.group(1) : null;
  }
}
