package com.goldys.platform.semantic;

import java.time.LocalDate;
import java.util.List;

public interface ProductCategoryMetricsQuery {

  List<CategorySales> salesByCategory(LocalDate from, LocalDate to);

  List<FoodBevSplit> dailyFoodBev(LocalDate from, LocalDate to);
}
