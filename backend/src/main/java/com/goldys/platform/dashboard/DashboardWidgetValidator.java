package com.goldys.platform.dashboard;

import com.goldys.platform.semantic.catalog.Dimension;
import com.goldys.platform.semantic.catalog.MetricCatalog;
import com.goldys.platform.semantic.catalog.MetricDefinition;
import com.goldys.platform.semantic.catalog.MetricExecutionLimits;
import com.goldys.platform.semantic.catalog.MetricId;
import com.goldys.platform.semantic.catalog.MetricQuery;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Component;

@Component
public class DashboardWidgetValidator {
  private static final Set<String> RENDER_TYPES =
      Set.of("stat", "time-series", "bar-chart", "table", "ranked-list");
  private static final List<String> SINGLE_TIME_SERIES_RENDER_ORDER =
      List.of("stat", "time-series", "bar-chart", "table");
  private static final Set<String> SINGLE_TIME_SERIES_RENDER_TYPES =
      Set.copyOf(SINGLE_TIME_SERIES_RENDER_ORDER);
  private static final Set<String> COMPOSITE_RENDER_TYPES =
      Set.of("time-series", "bar-chart", "table");
  private static final String RANKED_LIST = "ranked-list";

  private final MetricCatalog catalog;

  public DashboardWidgetValidator(MetricCatalog catalog) {
    this.catalog = catalog;
  }

  public List<String> renderTypesFor(MetricId metric) {
    if (metric == MetricId.PRODUCT_TOP_SELLERS) return List.of(RANKED_LIST);
    return SINGLE_TIME_SERIES_RENDER_ORDER;
  }

  public void validate(SavedWidget widget) {
    if (widget.isText()) {
      int limit = "heading".equals(widget.renderType()) ? 200 : 5000;
      if (widget.content() == null
          || widget.content().length() > limit
          || !widget.queries().isEmpty()
          || widget.savedQueryId() != null) {
        throw new IllegalArgumentException(
            "Text blocks require bounded text and cannot contain queries.");
      }
      return;
    }
    if (widget.content() != null) {
      throw new IllegalArgumentException("Only text blocks may contain text.");
    }
    if (widget.savedQueryId() != null) {
      if (!"query".equals(widget.renderType())) {
        throw new IllegalArgumentException("A saved-query widget must render as 'query'.");
      }
      if (!widget.queries().isEmpty()) {
        throw new IllegalArgumentException("A saved-query widget carries no metric queries.");
      }
      return;
    }
    if (widget.renderType() == null || !RENDER_TYPES.contains(widget.renderType())) {
      throw new IllegalArgumentException("Unsupported render type: " + widget.renderType());
    }
    List<MetricQuery> queries = widget.queries();
    if (queries.isEmpty() || queries.size() > 4) {
      throw new IllegalArgumentException("Widget queries must number between 1 and 4.");
    }
    boolean anyRanked = queries.stream().anyMatch(q -> q.metric() == MetricId.PRODUCT_TOP_SELLERS);
    if (anyRanked) {
      if (queries.size() != 1 || !RANKED_LIST.equals(widget.renderType())) {
        throw new IllegalArgumentException(
            "A ranked-list metric requires a single query rendered as 'ranked-list'.");
      }
    } else if (queries.size() == 1) {
      if (!SINGLE_TIME_SERIES_RENDER_TYPES.contains(widget.renderType())) {
        throw new IllegalArgumentException(
            "Render type " + widget.renderType() + " is not supported for this metric.");
      }
    } else if (!COMPOSITE_RENDER_TYPES.contains(widget.renderType())) {
      throw new IllegalArgumentException(
          "Render type " + widget.renderType() + " is not supported for a composite widget.");
    }
    MetricExecutionLimits.validateBatch(queries);
    for (MetricQuery query : queries) {
      catalog.validateQuery(query);
      catalog.validatePresentation(query.metric(), widget.renderType());
      MetricDefinition definition = catalog.definition(query.metric());
      for (Dimension dimension : query.dimensions()) {
        if (!definition.validDimensions().contains(dimension)) {
          throw new IllegalArgumentException(
              "Dimension " + dimension + " is not valid for metric " + query.metric().value());
        }
      }
    }
  }
}
