package com.goldys.platform.reporting;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.metrics.OperationalMetrics;
import com.goldys.platform.semantic.catalog.MetricCatalog;
import com.goldys.platform.semantic.catalog.MetricExecutionLimits;
import com.goldys.platform.semantic.catalog.MetricQuery;
import io.micrometer.core.instrument.Timer;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class ToolDispatcher {
  private final ToolRegistry registry;
  private final PermissionService permissions;
  private final MetricCatalog catalog;
  private final OperationalMetrics metrics;

  public ToolDispatcher(
      ToolRegistry registry,
      PermissionService permissions,
      MetricCatalog catalog,
      OperationalMetrics metrics) {
    this.registry = registry;
    this.permissions = permissions;
    this.catalog = catalog;
    this.metrics = metrics;
  }

  public ToolResult dispatch(ToolId id, ToolInput input, UserRole role) {
    ReportingTool tool =
        registry.find(id).orElseThrow(() -> new IllegalArgumentException("Unknown tool: " + id));
    permissions.require(role, tool.resource(), PermissionAction.READ);
    List<MetricQuery> queries = List.copyOf(tool.toMetricQueries(input));
    java.util.Set<com.goldys.platform.semantic.catalog.MetricId> operands =
        new java.util.HashSet<>(tool.referencedMetrics(input));
    queries.stream().map(MetricQuery::metric).forEach(operands::add);
    for (var metric : operands) {
      for (String resource : catalog.requiredPermissions(metric)) {
        permissions.require(role, new ResourceKey(resource), PermissionAction.READ);
      }
    }
    if (!queries.isEmpty()) {
      MetricExecutionLimits.validateBatch(queries);
      queries.forEach(catalog::validateQuery);
    }
    Timer.Sample sample = metrics.start();
    try {
      return tool instanceof MetricReportingTool metricTool
          ? metricTool.executePrepared(queries)
          : tool.execute(input, role);
    } catch (RuntimeException e) {
      metrics.toolFailure(id.name());
      throw e;
    } finally {
      metrics.stopTool(sample, id.name());
    }
  }
}
