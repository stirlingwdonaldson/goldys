package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface ActualCogsQuery {
  int CLOSING_WINDOW_DAYS = 3;
  String STOCKTAKE_OUTLET = "Goldy's Tavern - DTP";
  int TYPICAL_VALUE_DAYS = 56;
  int PREVIOUS_COUNT_DAYS = 14;
  BigDecimal MAX_UNCOUNTED_SHARE = new BigDecimal("0.15");
  String FOOD_GL = "500";
  String BEV_GL = "502";

  record Stocktake(
      int stocktakeId, LocalDate date, BigDecimal value, BigDecimal food, BigDecimal bev) {}

  record Side(
      BigDecimal openingStock,
      BigDecimal purchasesExGst,
      BigDecimal closingStock,
      BigDecimal cogs) {}

  enum Status {
    CLOSED,
    WAITING_FOR_COUNT,
    NO_COUNT,
    INCOMPLETE
  }

  record Week(
      LocalDate weekStart,
      LocalDate weekEnd,
      Stocktake opening,
      Stocktake closing,
      BigDecimal purchasesExGst,
      int invoices,
      BigDecimal cogs,
      Status status,
      String missingReason,
      BigDecimal ctbCogs,
      BigDecimal ctbDifference,
      Side food,
      Side bev,
      BigDecimal otherGlPurchasesExGst,
      BigDecimal unclassifiedPurchasesExGst) {}

  List<Week> weeks(LocalDate from, LocalDate to);
}
