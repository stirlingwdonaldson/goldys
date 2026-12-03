package com.goldys.platform.conversational;

import com.goldys.platform.semantic.catalog.MetricProvenance;
import com.goldys.platform.widget.WidgetSpec;
import java.time.Instant;
import java.util.List;
import java.util.Objects;

public record AnswerPayload(
    List<WidgetSpec> widgets,
    List<TraceEntry> trace,
    Instant asOf,
    List<String> notices,
    DashboardDraft draft,
    String provider,
    String model) {

  public AnswerPayload(
      List<WidgetSpec> widgets,
      List<TraceEntry> trace,
      Instant asOf,
      List<String> notices,
      DashboardDraft draft) {
    this(widgets, trace, asOf, notices, draft, null, null);
  }

  public AnswerPayload {
    widgets = widgets == null ? List.of() : List.copyOf(widgets);
    trace = trace == null ? List.of() : List.copyOf(trace);
    Objects.requireNonNull(asOf, "asOf");
    notices = notices == null ? List.of() : List.copyOf(notices);
  }

  public record TraceEntry(String tool, String description, List<MetricProvenance> provenance) {}
}
