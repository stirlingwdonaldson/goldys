package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record StockVarianceInput(
    String sourceSystem,
    LocalDate openingDate,
    LocalDate closingDate,
    BigDecimal varianceTotal,
    List<Line> lines,
    UUID rawRecordId) {
  public StockVarianceInput {
    lines = List.copyOf(lines);
  }

  public record Line(
      int stockSupplierId,
      String stockCode,
      String description,
      String category,
      String unit,
      BigDecimal unitCost,
      BigDecimal openingCount,
      BigDecimal purchased,
      BigDecimal sold,
      BigDecimal expectedCount,
      BigDecimal closingCount,
      BigDecimal variance,
      BigDecimal varianceAmount) {}
}
