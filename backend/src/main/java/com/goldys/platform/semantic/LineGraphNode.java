package com.goldys.platform.semantic;

import java.math.BigDecimal;

public record LineGraphNode(
    String productNameKey,
    String stockCode,
    BigDecimal quantity,
    BigDecimal unitCost,
    BigDecimal lineTotal,
    String uom,
    BigDecimal lineTotalIncTax,
    BigDecimal lineGstAmount,
    BigDecimal lineTaxRate,
    Boolean incGst) {

  public LineGraphNode(
      String productNameKey,
      String stockCode,
      BigDecimal quantity,
      BigDecimal unitCost,
      BigDecimal lineTotal,
      String uom) {
    this(productNameKey, stockCode, quantity, unitCost, lineTotal, uom, null, null, null, null);
  }
}
