package com.goldys.platform.semantic;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ProductMetricsQuery {

  default List<TopSeller> topSellers(LocalDate from, LocalDate to, int limit) {
    return qualifiedTopSellers(from, to, limit).items();
  }

  ProductRanking qualifiedTopSellers(LocalDate from, LocalDate to, int limit);

  List<ProductSalesMetric> productSales(LocalDate from, LocalDate to);

  List<ProductSalesMetric> dailyTotals(LocalDate from, LocalDate to);

  long productCount(LocalDate from, LocalDate to);

  Optional<ProductSalesMetric> productSales(LocalDate date, String productName);

  long openConflicts();
}
