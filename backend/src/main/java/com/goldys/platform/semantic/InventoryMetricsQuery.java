package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface InventoryMetricsQuery {

  List<InventoryMetric> dailyInventory(LocalDate from, LocalDate to);

  BigDecimal purchases(LocalDate from, LocalDate to);

  BigDecimal wastage(LocalDate from, LocalDate to);

  /**
   * Last venue date on which the invoice source was pulled without an invoice failure. Invoices are
   * events: up to this date a day with no invoice has no recorded purchases; after it, the day is
   * not yet known. Empty when no clean pull exists.
   */
  java.util.Optional<LocalDate> purchasesRecordedThrough();
}
