package com.goldys.platform.widget;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;

@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, include = JsonTypeInfo.As.PROPERTY, property = "type")
@JsonSubTypes({
  @JsonSubTypes.Type(value = ChartWidgetSpec.class, name = "chart"),
  @JsonSubTypes.Type(value = StatWidgetSpec.class, name = "stat"),
  @JsonSubTypes.Type(value = TimeSeriesWidgetSpec.class, name = "time-series"),
  @JsonSubTypes.Type(value = BarChartWidgetSpec.class, name = "bar-chart"),
  @JsonSubTypes.Type(value = TableWidgetSpec.class, name = "table"),
  @JsonSubTypes.Type(value = RankedListWidgetSpec.class, name = "ranked-list"),
})
public sealed interface WidgetSpec
    permits ChartWidgetSpec,
        StatWidgetSpec,
        TimeSeriesWidgetSpec,
        BarChartWidgetSpec,
        TableWidgetSpec,
        RankedListWidgetSpec {

  int SCHEMA_VERSION = 2;

  int schemaVersion();

  String id();

  String title();

  String description();

  WidgetQuery query();
}
