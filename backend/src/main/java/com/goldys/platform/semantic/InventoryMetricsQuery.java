package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface InventoryMetricsQuery {

  List<InventoryMetric> dailyInventory(LocalDate from, LocalDate to);

  BigDecimal purchases(LocalDate from, LocalDate to);

  BigDecimal wastage(LocalDate from, LocalDate to);

  java.util.Optional<LocalDate> purchasesRecordedThrough();
}
