package com.goldys.platform.reporting;

import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.RecipeCosting;
import com.goldys.platform.semantic.RecipeMetricsQuery;
import com.goldys.platform.widget.Column;
import com.goldys.platform.widget.TableWidgetSpec;
import com.goldys.platform.widget.WidgetSpec;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;

@Component
public class GetRecipeCostingTool implements ReportingTool {
  private final RecipeMetricsQuery metrics;

  public GetRecipeCostingTool(RecipeMetricsQuery metrics) {
    this.metrics = metrics;
  }

  @Override
  public ToolId id() {
    return ToolId.GET_RECIPE_COSTING;
  }

  @Override
  public String name() {
    return "get_recipe_costing";
  }

  @Override
  public String description() {
    return "Recipe costs and menu prices with source, coverage and freshness qualifications. "
        + "Returns recipe_id for get_recipe_ingredients. Limit defaults to 50 (0 also means 50), maximum 500; the result states truncation. "
        + "Missing margin/GP remain unavailable; theoretical recipe cost is not observed sales-linked cost.";
  }

  @Override
  public Class<? extends ToolInput> inputType() {
    return GetRecipeCostingInput.class;
  }

  @Override
  public ResourceKey resource() {
    return new ResourceKey("recipes.cost");
  }

  @Override
  public ToolResult execute(ToolInput input, UserRole role) {
    GetRecipeCostingInput in = require(input);
    List<RecipeCosting> rows = metrics.costing();
    int total = rows.size();
    if (rows.size() > in.limit()) {
      rows = rows.subList(0, in.limit());
    }
    List<Column> columns =
        List.of(
            new Column("recipe_id", "Recipe ID", null),
            new Column("recipe", "Recipe", null),
            new Column("folder", "Folder", null),
            new Column("yield", "Yield", null),
            new Column("cost_per_portion", "Cost/portion", "currency"),
            new Column("actual_cost", "Actual cost", "currency"),
            new Column("cost_gap", "Cost gap", "currency"),
            new Column("menu_price", "Menu price", "currency"),
            new Column("margin", "Margin", "currency"),
            new Column("gp_percent", "GP%", "percent"),
            new Column("cost_source", "Cost source", null),
            new Column("price_source", "Price source", null),
            new Column("coverage", "Coverage", null),
            new Column("captured_at", "Captured at", null),
            new Column("stale", "Stale", null));
    List<Map<String, Object>> tableRows =
        rows.stream()
            .map(
                r -> {
                  Map<String, Object> row = new LinkedHashMap<>();
                  row.put("recipe_id", r.recipeId());
                  row.put("recipe", r.name());
                  row.put("folder", r.folder());
                  row.put("yield", r.portionSize());
                  row.put("cost_per_portion", r.costPerPortion());
                  row.put("actual_cost", r.actualCost());
                  row.put("cost_gap", r.costGap());
                  row.put("menu_price", r.menuPrice());
                  row.put("margin", r.margin());
                  row.put("gp_percent", r.gpPercent());
                  row.put("cost_source", r.costSource());
                  row.put("price_source", r.priceSource());
                  row.put("coverage", r.coverage());
                  row.put("captured_at", r.capturedAt() == null ? null : r.capturedAt().toString());
                  row.put("stale", r.stale());
                  return row;
                })
            .toList();
    WidgetSpec widget =
        new TableWidgetSpec(
            UUID.randomUUID().toString(), "Recipe costing", null, columns, tableRows, null);
    return new ToolResult(
        widget,
        List.of(
            "Returned "
                + rows.size()
                + " of "
                + total
                + " recipe rows; truncated: "
                + (rows.size() < total)
                + ".",
            "Recipe costs retain their recorded yield/unit and source qualifications; they are not observed sales-linked cost. "
                + "Null margin, GP and cost gap are unavailable, not zero. Recorded zero costs alone do not establish free or uncosted products."),
        List.of(),
        List.of());
  }

  private static GetRecipeCostingInput require(ToolInput input) {
    if (!(input instanceof GetRecipeCostingInput in)) {
      throw new IllegalArgumentException(
          "Expected GetRecipeCostingInput, got " + input.getClass().getSimpleName());
    }
    return in;
  }
}
