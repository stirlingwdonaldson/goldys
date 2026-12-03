package com.goldys.platform.semantic;

import java.time.LocalDate;
import java.util.List;

public interface SaleItemMetricsQuery {

  List<SaleItemMix> dailyByCategory(LocalDate from, LocalDate to);
}
