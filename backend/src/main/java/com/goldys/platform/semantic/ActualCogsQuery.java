package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface ActualCogsQuery {
  int CLOSING_WINDOW_DAYS = 3;
  String STOCKTAKE_OUTLET = "Goldy's Tavern - DTP";
  int TYPICAL_VALUE_DAYS = 56;
  String FOOD_GL = "500";
  String BEV_GL = "502";

  /** Header value, and its Food and Bev shares in proportion to the counted lines' GL codes. */
  record Stocktake(
      int stocktakeId, LocalDate date, BigDecimal value, BigDecimal food, BigDecimal bev) {}

  record Side(
      BigDecimal openingStock,
      BigDecimal purchasesExGst,
      BigDecimal closingStock,
      BigDecimal cogs) {}

  /**
   * COGS is Food plus Bev. Purchases coded to other GL accounts, and those with no GL code, are
   * left out and returned so the page can name them.
   */
  record Week(
      LocalDate weekStart,
      LocalDate weekEnd,
      Stocktake opening,
      Stocktake closing,
      BigDecimal purchasesExGst,
      int invoices,
      BigDecimal cogs,
      String missingReason,
      BigDecimal ctbCogs,
      BigDecimal ctbDifference,
      Side food,
      Side bev,
      BigDecimal otherGlPurchasesExGst,
      BigDecimal unclassifiedPurchasesExGst) {}

  List<Week> weeks(LocalDate from, LocalDate to);
}
