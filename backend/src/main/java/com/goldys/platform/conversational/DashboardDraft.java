package com.goldys.platform.conversational;

import com.goldys.platform.dashboard.DashboardFilters;
import com.goldys.platform.dashboard.SavedWidget;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

public record DashboardDraft(
    String title,
    String description,
    DashboardFilters filters,
    List<SavedWidget> widgets,
    UUID dashboardId) {
  public DashboardDraft {
    Objects.requireNonNull(title, "title");
    Objects.requireNonNull(filters, "filters");
    widgets = widgets == null ? List.of() : List.copyOf(widgets);
  }
}
