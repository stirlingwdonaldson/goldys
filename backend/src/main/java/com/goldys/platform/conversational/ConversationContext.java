package com.goldys.platform.conversational;

import com.goldys.platform.reporting.ReportingTool;
import com.goldys.platform.reporting.ToolId;
import com.goldys.platform.reporting.ToolResult;
import com.goldys.platform.semantic.catalog.MetricProvenance;
import com.goldys.platform.widget.WidgetSpec;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

public class ConversationContext {
  private final List<AnswerPayload.TraceEntry> trace = new CopyOnWriteArrayList<>();
  private final List<WidgetSpec> widgets = new CopyOnWriteArrayList<>();
  private final List<String> notices = new CopyOnWriteArrayList<>();
  private final List<MetricProvenance> metricEvidence = new CopyOnWriteArrayList<>();
  private final Instant asOf = Instant.now();
  private volatile DashboardDraft draft;
  private volatile String provider;
  private volatile String model;

  public void recordModel(String provider, String model) {
    if (model != null && !model.isBlank()) {
      this.provider = provider;
      this.model = model;
    }
  }

  private volatile boolean toolInvoked;
  private volatile boolean hasUnqualifiedDataResult;
  private volatile boolean hasNumericValue;
  private volatile boolean toolLimitReached;

  public void markToolLimitReached() {
    toolLimitReached = true;
  }

  public boolean hasReachedToolLimit() {
    return toolLimitReached;
  }

  public void markToolInvoked() {
    toolInvoked = true;
  }

  public boolean hasToolInvocations() {
    return toolInvoked;
  }

  public void record(ReportingTool tool, ToolResult result) {
    trace.add(new AnswerPayload.TraceEntry(tool.name(), tool.description(), result.provenance()));
    widgets.add(result.widget());
    notices.addAll(result.notices());
    metricEvidence.addAll(result.provenance());
    hasNumericValue |= containsNumericValue(result.widget());
    if (result.provenance().isEmpty() && tool.id() != ToolId.DESCRIBE_METRICS) {
      hasUnqualifiedDataResult = true;
    }
  }

  public boolean hasOnlyMissingMetricEvidence() {
    return !hasUnqualifiedDataResult
        && !hasNumericValue
        && !metricEvidence.isEmpty()
        && metricEvidence.stream()
            .allMatch(
                p ->
                    p.coverage() != null
                        && p.coverage().observedDates().isEmpty()
                        && !p.coverage().missingDates().isEmpty());
  }

  private static boolean containsNumericValue(WidgetSpec widget) {
    return switch (widget) {
      case com.goldys.platform.widget.TableWidgetSpec table ->
          table.rows().stream().anyMatch(row -> row.get("value") instanceof Number);
      case com.goldys.platform.widget.TimeSeriesWidgetSpec series ->
          series.series().stream().flatMap(s -> s.points().stream()).anyMatch(p -> p.y() != null);
      case com.goldys.platform.widget.StatWidgetSpec stat -> stat.value() != null;
      default -> true;
    };
  }

  public void recordDraft(DashboardDraft draft) {
    this.draft = draft;
  }

  public DashboardDraft draft() {
    return draft;
  }

  public AnswerPayload toAnswerPayload() {
    return new AnswerPayload(
        List.copyOf(widgets),
        List.copyOf(trace),
        asOf,
        List.copyOf(notices),
        draft,
        provider,
        model);
  }
}
