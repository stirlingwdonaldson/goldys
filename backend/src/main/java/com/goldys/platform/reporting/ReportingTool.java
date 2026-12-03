package com.goldys.platform.reporting;

import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import java.util.List;

public interface ReportingTool {
  ToolId id();

  String name();

  String description();

  Class<? extends ToolInput> inputType();

  ResourceKey resource();

  ToolResult execute(ToolInput input, UserRole role);

  default java.util.Set<com.goldys.platform.semantic.catalog.MetricId> referencedMetrics(
      ToolInput input) {
    return java.util.Set.of();
  }

  default List<com.goldys.platform.semantic.catalog.MetricQuery> toMetricQueries(ToolInput input) {
    return List.of();
  }
}
