package com.goldys.platform.semantic.catalog;

import java.util.Set;

public interface MetricExecutor {
  Set<MetricId> ids();

  MetricResult evaluate(MetricQuery query);
}
