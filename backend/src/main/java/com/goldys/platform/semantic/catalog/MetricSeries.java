package com.goldys.platform.semantic.catalog;

import java.util.List;

public record MetricSeries(String dimensionValue, List<MetricPoint> points) {
  public MetricSeries {
    points = points == null ? List.of() : List.copyOf(points);
  }
}
