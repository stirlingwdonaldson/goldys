package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public interface StockVarianceQuery {
  BigDecimal MIN_COUNTED_SHARE = new BigDecimal("0.5");
  int LARGEST_ITEMS = 10;

  Periods periods(LocalDate from, LocalDate to);

  enum GroupKey {
    FOOD,
    BEV,
    KEGS,
    OTHER
  }

  record Periods(List<Period> periods, List<String> skippedStocktakes) {}

  record Period(
      int openingStocktakeId,
      LocalDate openingDate,
      int closingStocktakeId,
      LocalDate closingDate,
      Instant recordedAt,
      String missingReason,
      List<Group> groups) {}

  record Group(
      GroupKey key,
      BigDecimal variance,
      BigDecimal under,
      BigDecimal over,
      BigDecimal openingValue,
      BigDecimal closingValue,
      int itemsCounted,
      int itemsNotCounted,
      int itemsCountedOnce,
      int itemsWithoutSales,
      BigDecimal varianceWithoutSales,
      String missingReason,
      List<Item> largest) {}

  record Item(
      String stockCode,
      String description,
      String category,
      BigDecimal variance,
      boolean salesRecorded,
      boolean countedOnce) {}
}
