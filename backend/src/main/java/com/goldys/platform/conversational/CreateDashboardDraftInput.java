package com.goldys.platform.conversational;

import com.goldys.platform.dashboard.DashboardFilters;
import com.goldys.platform.dashboard.SavedWidget;
import com.goldys.platform.reporting.ToolInput;
import java.util.List;
import java.util.UUID;

public record CreateDashboardDraftInput(
    String title,
    String description,
    DashboardFilters filters,
    List<SavedWidget> widgets,
    UUID dashboardId)
    implements ToolInput {
  public CreateDashboardDraftInput {
    filters = filters == null ? DashboardFilters.empty() : filters;
    widgets = widgets == null ? List.of() : List.copyOf(widgets);
  }

  public CreateDashboardDraftInput(
      String title, String description, DashboardFilters filters, List<SavedWidget> widgets) {
    this(title, description, filters, widgets, null);
  }
}
