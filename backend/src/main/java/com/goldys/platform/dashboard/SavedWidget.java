package com.goldys.platform.dashboard;

import com.goldys.platform.semantic.catalog.MetricQuery;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

public record SavedWidget(
    String id,
    String renderType,
    List<MetricQuery> queries,
    WidgetLayout layout,
    UUID savedQueryId,
    String content) {
  public SavedWidget {
    Objects.requireNonNull(id, "id");
    Objects.requireNonNull(renderType, "renderType");
    queries = queries == null ? List.of() : List.copyOf(queries);
    Objects.requireNonNull(layout, "layout");
  }

  public SavedWidget(
      String id,
      String renderType,
      List<MetricQuery> queries,
      WidgetLayout layout,
      UUID savedQueryId) {
    this(id, renderType, queries, layout, savedQueryId, null);
  }

  @com.fasterxml.jackson.annotation.JsonIgnore
  public boolean isText() {
    return "heading".equals(renderType) || "text".equals(renderType);
  }

  public SavedWidget(String id, String renderType, List<MetricQuery> queries, WidgetLayout layout) {
    this(id, renderType, queries, layout, null, null);
  }
}
