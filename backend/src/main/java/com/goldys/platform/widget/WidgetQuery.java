package com.goldys.platform.widget;

import java.util.Map;
import java.util.Objects;

public record WidgetQuery(String tool, Map<String, Object> input) {
  public WidgetQuery {
    Objects.requireNonNull(tool, "tool");
    input = input == null ? Map.of() : Map.copyOf(input);
  }
}
