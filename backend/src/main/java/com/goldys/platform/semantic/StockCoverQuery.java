package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Stock-item evidence for the top-item stock cover forecast. Every quantity is in CTB stock
 * <em>packs</em> (a keg, a bottle, a bag): the unit CTB stocktake and invoice quantities are
 * counted in, whatever unit label the line carries.
 */
public interface StockCoverQuery {

  /**
   * Recipe-derived stock usage from sold items between {@code from} and {@code to} inclusive. Every
   * size of an item (pint, pot, jug) converts through its CTB recipe into the same stock item, so
   * sizes are combined by construction.
   */
  StockUsage usage(LocalDate from, LocalDate to);

  /** The latest stocktake on or before {@code onOrBefore} that looks like a complete count. */
  Optional<CountSnapshot> latestCompleteCount(LocalDate onOrBefore);

  /** Current invoice lines with a stock code, dated between {@code from} and {@code to}. */
  List<Receipt> receipts(LocalDate from, LocalDate to);

  record StockUsage(
      Set<LocalDate> tradingDates,
      List<StockItemUsage> items,
      Map<LocalDate, BigDecimal> servesByDate,
      Map<LocalDate, BigDecimal> convertedServesByDate) {}

  record StockItemUsage(
      String stockCode,
      String description,
      String supplierName,
      BigDecimal packSize,
      String packUnit,
      BigDecimal costPerPack,
      /** Litres or kilograms in one pack; {@code null} for counted (each) stock. */
      BigDecimal volumePerPack,
      /** {@code l} or {@code kg}, or {@code null} for counted stock. */
      String volumeUnit,
      Map<LocalDate, BigDecimal> packsByDate,
      Map<LocalDate, Map<String, BigDecimal>> servesByDateAndItem) {}

  record CountSnapshot(int stocktakeId, LocalDate date, Map<String, List<CountedLine>> lines) {}

  record CountedLine(BigDecimal quantity, BigDecimal unitCost) {}

  record Receipt(String stockCode, LocalDate date, BigDecimal quantity, BigDecimal unitCost) {}
}
