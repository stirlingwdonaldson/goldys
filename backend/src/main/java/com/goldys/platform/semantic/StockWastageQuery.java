package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** Current source records behind the wastage and stocktake previews; nothing here aggregates. */
public interface StockWastageQuery {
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

  /**
   * Header plus counts over its current lines. {@code knownLineValue} sums only lines with a value;
   * {@code linesWithoutValue} says how many it leaves out.
   */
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
