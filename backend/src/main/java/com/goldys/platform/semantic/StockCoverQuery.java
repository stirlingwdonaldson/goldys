package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

public interface StockCoverQuery {

  StockUsage usage(LocalDate from, LocalDate to);

  Optional<CountSnapshot> latestCompleteCount(LocalDate onOrBefore);

  Optional<CountSnapshot> earliestCompleteCount(LocalDate from, LocalDate onOrBefore);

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
      BigDecimal volumePerPack,
      String volumeUnit,
      Map<LocalDate, BigDecimal> packsByDate,
      Map<LocalDate, BigDecimal> pouredPacksByDate,
      Map<LocalDate, Map<String, BigDecimal>> servesByDateAndItem) {}

  record CountSnapshot(int stocktakeId, LocalDate date, Map<String, List<CountedLine>> lines) {}

  record CountedLine(BigDecimal quantity, BigDecimal unitCost) {}

  record Receipt(String stockCode, LocalDate date, BigDecimal quantity, BigDecimal unitCost) {}
}
