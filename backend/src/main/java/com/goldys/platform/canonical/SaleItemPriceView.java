package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;

public record SaleItemPriceView(
    String itemName,
    BigDecimal soldPriceIncTax,
    BigDecimal costIncTax,
    LocalDate tradingDate,
    com.goldys.platform.semantic.RecipeEvidence evidence) {
  public SaleItemPriceView(
      String itemName,
      java.math.BigDecimal soldPriceIncTax,
      java.math.BigDecimal costIncTax,
      java.time.LocalDate tradingDate) {
    this(itemName, soldPriceIncTax, costIncTax, tradingDate, null);
  }
}
