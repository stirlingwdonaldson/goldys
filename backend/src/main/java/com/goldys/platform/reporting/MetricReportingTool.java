package com.goldys.platform.reporting;

import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.catalog.MetricExecutionLimits;
import com.goldys.platform.semantic.catalog.MetricId;
import com.goldys.platform.semantic.catalog.MetricQuery;
import com.goldys.platform.semantic.catalog.MetricQueryService;
import com.goldys.platform.semantic.catalog.MetricResult;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

public abstract class MetricReportingTool implements ReportingTool {
  private final MetricQueryService metrics;
  protected final WidgetRenderer renderer;

  protected MetricReportingTool(MetricQueryService metrics, WidgetRenderer renderer) {
    this.metrics = metrics;
    this.renderer = renderer;
  }

  @Override
  public abstract List<MetricQuery> toMetricQueries(ToolInput input);

  @Override
  public final ToolResult execute(ToolInput input, UserRole role) {
    return executePrepared(List.copyOf(toMetricQueries(input)));
  }

  final ToolResult executePrepared(List<MetricQuery> queries) {
    MetricExecutionLimits.validateBatch(queries);
    List<MetricResult> results = queries.stream().map(metrics::query).toList();
    List<String> notices = new ArrayList<>();
    results.forEach(
        result ->
            result
                .notices()
                .forEach(
                    notice ->
                        notices.add(
                            results.size() == 1
                                ? notice
                                : result.metric().value()
                                    + " ("
                                    + result.provenance().range().from()
                                    + " to "
                                    + result.provenance().range().to()
                                    + "): "
                                    + notice)));
    notices.addAll(additionalNotices(queries, results));
    var displayed = presentationResults(results);
    return new ToolResult(
        renderWidget(UUID.randomUUID().toString(), displayed),
        notices,
        results.stream().map(MetricResult::provenance).toList(),
        relatedMetrics(results));
  }

  protected com.goldys.platform.widget.WidgetSpec renderWidget(
      String id, List<MetricResult> results) {
    return renderer.render(id, renderType(results), results);
  }

  protected List<MetricResult> presentationResults(List<MetricResult> results) {
    return results;
  }

  protected abstract String renderType(List<MetricResult> results);

  protected List<String> additionalNotices(List<MetricQuery> queries, List<MetricResult> results) {
    return List.of();
  }

  protected List<MetricId> relatedMetrics(List<MetricResult> results) {
    return List.of();
  }
}
