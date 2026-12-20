package com.goldys.platform.reconciliation;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

final class TradingDayCapture {
  private TradingDayCapture() {}

  static boolean afterDayEnded(LocalDate tradingDate, Instant recordedAt, ZoneId zone) {
    return !recordedAt.isBefore(tradingDate.plusDays(1).atStartOfDay(zone).toInstant());
  }
}
