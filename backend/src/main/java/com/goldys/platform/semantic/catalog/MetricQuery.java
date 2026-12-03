package com.goldys.platform.semantic.catalog;

import java.util.Set;

public record MetricQuery(
    MetricId metric,
    TimeRange range,
    TimeGrain grain,
    Set<Dimension> dimensions,
    Comparison comparison) {
  public MetricQuery {
    if (metric == null) {
      throw new IllegalArgumentException("Unknown metric: null");
    }
    if (range == null) {
      throw new IllegalArgumentException("range is required");
    }
    if (grain == null) {
      throw new IllegalArgumentException("grain is required");
    }
    dimensions = dimensions == null ? Set.of() : Set.copyOf(dimensions);
  }
}
