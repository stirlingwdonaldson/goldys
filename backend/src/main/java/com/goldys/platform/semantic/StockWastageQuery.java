package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface StockWastageQuery {
  BigDecimal MIN_SHARE_OF_TOTAL_IN_LINES = new BigDecimal("0.98");

  static boolean linesMissing(BigDecimal sourceTotal, BigDecimal lineValue) {
    if (sourceTotal == null || sourceTotal.signum() <= 0) return false;
    BigDecimal received = lineValue == null ? BigDecimal.ZERO : lineValue;
    return received.compareTo(sourceTotal.multiply(MIN_SHARE_OF_TOTAL_IN_LINES)) < 0;
  }

  List<WastageLine> wastageLines(LocalDate from, LocalDate to, int limit);

  List<StocktakeHeader> stocktakes(LocalDate from, LocalDate to, int limit);

  List<StocktakeLine> stocktakeLines(int stocktakeId, int limit);

  record WastageLine(
      String sourceSystem,
      String sourceRecordRef,
      int wastageRecordId,
      int lineId,
      LocalDate date,
      String productName,
      Integer recipeId,
      String supplierName,
      BigDecimal quantity,
      String unit,
      String unitSize,
      BigDecimal unitCost,
      BigDecimal lineValue,
      String reason,
      String salesNature) {}

  record StocktakeHeader(
      String sourceSystem,
      int stocktakeId,
      LocalDate date,
      String description,
      String outletName,
      BigDecimal sourceTotalValue,
      Boolean partial,
      Boolean locked,
      int lineCount,
      int linesWithoutValue,
      BigDecimal knownLineValue,
      int areaCount) {}

  record StocktakeLine(
      String sourceRecordRef,
      int lineId,
      String area,
      Integer stockId,
      String stockCode,
      String productName,
      String supplierName,
      BigDecimal quantity,
      String unit,
      BigDecimal unitCost,
      BigDecimal lineValue) {}
}
