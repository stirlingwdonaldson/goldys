package com.goldys.platform.connectors.ctb;

import java.math.BigDecimal;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(3)
public class BeverageCaseInvoicePdfExtractor extends LinearizedColumnPdfExtractor {

  private static final Pattern HEADER = Pattern.compile("QTY\\s+CODE\\s+DESCRIPTION\\s+UNIT PRICE");

  private static final Pattern CASE_QUANTITY =
      Pattern.compile("(\\d+(?:\\.\\d+)?)\\s+(\\S+)\\s*/\\s*(\\d+(?:\\.\\d+)?)\\s+(\\S+)");

  public BeverageCaseInvoicePdfExtractor() {
    super(HEADER, 4);
  }

  @Override
  protected PdfExtractedLine mapRow(String[] cells) {
    Matcher quantity = CASE_QUANTITY.matcher(cells[0].trim());
    BigDecimal unitPrice = number(cells[3]);
    if (!quantity.matches() || unitPrice == null) {
      return null;
    }
    return new PdfExtractedLine(
        cells[1].trim(),
        cells[2].trim(),
        number(quantity.group(1)),
        quantity.group(2),
        number(quantity.group(3)),
        null,
        null,
        null);
  }
}
