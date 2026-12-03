package com.goldys.platform.semantic;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface SalesMetricsQuery {

  List<DailySalesMetric> dailySales(LocalDate from, LocalDate to);

  Optional<DailySalesMetric> latestTradingDay();

  long openConflicts();
}
