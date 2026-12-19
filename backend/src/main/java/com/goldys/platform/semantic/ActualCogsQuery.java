package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface ActualCogsQuery {
  int CLOSING_WINDOW_DAYS = 3;
  String STOCKTAKE_OUTLET = "Goldy's Tavern - DTP";
  int TYPICAL_VALUE_DAYS = 56;

  record Stocktake(int stocktakeId, LocalDate date, BigDecimal value) {}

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
      BigDecimal ctbDifference) {}

  List<Week> weeks(LocalDate from, LocalDate to);
}
