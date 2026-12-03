package com.goldys.platform.dashboard;

import java.util.List;
import java.util.Objects;

public record DashboardTemplate(
    String id, String name, String description, List<SavedWidget> widgets) {
  public DashboardTemplate {
    Objects.requireNonNull(id, "id");
    Objects.requireNonNull(name, "name");
    widgets = widgets == null ? List.of() : List.copyOf(widgets);
  }
}
