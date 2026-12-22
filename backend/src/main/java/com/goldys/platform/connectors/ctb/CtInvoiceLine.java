package com.goldys.platform.connectors.ctb;

import java.math.BigDecimal;

public record CtInvoiceLine(
    String stockCode,
    String description,
    String rawQuantity,
    BigDecimal unitCostExTax,
    BigDecimal lineTotalExTax,
    BigDecimal unitCostIncTax,
    BigDecimal lineTotalIncTax,
    BigDecimal lineTax,
    BigDecimal lineDiscount,
    String lineTaxFlag,
    String stockGlCode) {
  boolean hasUnverifiedAmountBasis() {
    if (lineDiscount != null && lineDiscount.signum() != 0) return true;
    return lineTotalIncTax != null
        && lineTax != null
        && lineTotalIncTax
                .subtract(lineTotalExTax)
                .subtract(lineTax)
                .abs()
                .compareTo(new BigDecimal("0.02"))
            > 0;
  }
}
