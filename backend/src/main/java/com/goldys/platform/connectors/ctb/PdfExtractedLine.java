package com.goldys.platform.connectors.ctb;

import java.math.BigDecimal;

public record PdfExtractedLine(
    String stockCode,
    String description,
    BigDecimal quantity,
    String uom,
    BigDecimal unitQuantity,
    BigDecimal packSize,
    BigDecimal wetAmount,
    BigDecimal amountExTax,
    BigDecimal amountIncTax,
    BigDecimal gstAmount,
    BigDecimal taxRate,
    Boolean incGst) {

  public PdfExtractedLine(
      String stockCode,
      String description,
      BigDecimal quantity,
      String uom,
      BigDecimal unitQuantity,
      BigDecimal packSize,
      BigDecimal wetAmount,
      BigDecimal amountExTax) {
    this(
        stockCode,
        description,
        quantity,
        uom,
        unitQuantity,
        packSize,
        wetAmount,
        amountExTax,
        null,
        null,
        null,
        null);
  }
}
