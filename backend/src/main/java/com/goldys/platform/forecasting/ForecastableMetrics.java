package com.goldys.platform.forecasting;

import com.goldys.platform.semantic.catalog.MetricCatalog;
import com.goldys.platform.semantic.catalog.MetricId;
import java.util.Comparator;
import java.util.List;

public final class ForecastableMetrics {

  private ForecastableMetrics() {}

  public static boolean forecastable(MetricId id) {
    return id == MetricId.SALES_NET;
  }

  public static List<MetricId> forecastable(MetricCatalog catalog) {
    return catalog.ids().stream()
        .filter(ForecastableMetrics::forecastable)
        .sorted(Comparator.comparing(MetricId::value))
        .toList();
  }
}
