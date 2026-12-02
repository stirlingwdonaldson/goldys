package com.goldys.platform.reporting;

import com.goldys.platform.auth.*;
import com.goldys.platform.semantic.SourceProductRankingQuery;
import com.goldys.platform.semantic.catalog.MetricId;
import com.goldys.platform.widget.Column;
import com.goldys.platform.widget.TableWidgetSpec;
import java.util.*;
import org.springframework.stereotype.Component;

/** Both source permissions bind even when one source is selected; no new grants are implied. */
@Component
public class GetSourceProductRankingsTool implements ReportingTool {
  private final SourceProductRankingQuery query;

  public GetSourceProductRankingsTool(SourceProductRankingQuery query) {
    this.query = query;
  }

  public ToolId id() {
    return ToolId.GET_SOURCE_PRODUCT_RANKINGS;
  }

  public String name() {
    return "get_source_product_rankings";
  }

  public String description() {
    return "Rank historical products for ONE explicit source (LIGHTSPEED or CTB), inclusive from/to dates, by REVENUE or SIGNED_UNITS. Never add overlapping sources or infer a cutover. Net revenue only when every selected observation supports tax; otherwise the entire ranking is gross. Includes recorded signed returns and modifiers separately. Full-period ranking is unverified; partial coverage can change rank. name is an optional literal substring, page zero-based, limit 1–100. Use get_merchandise_history COVERAGE to discover retained historical bounds; recipe questions use recipe tools.";
  }

  public Class<? extends ToolInput> inputType() {
    return GetSourceProductRankingsInput.class;
  }

  public ResourceKey resource() {
    return new ResourceKey("sale-items.metrics");
  }

  public Set<MetricId> referencedMetrics(ToolInput input) {
    return Set.of(MetricId.PRODUCT_SALES_AMOUNT, MetricId.PRODUCT_SALES_QUANTITY);
  }

  public ToolResult execute(ToolInput input, UserRole role) {
    if (!(input instanceof GetSourceProductRankingsInput in))
      throw new IllegalArgumentException("Expected source ranking input");
    var result = query.rank(in.selection());
    List<Map<String, Object>> rows = new ArrayList<>();
    for (var item : result.items()) {
      Map<String, Object> row = new LinkedHashMap<>();
      row.put("identity", item.identity());
      row.put("name", item.name());
      row.put("signedUnits", item.signedUnits());
      row.put("revenue", item.revenue());
      row.put("observedDays", item.observedDays());
      rows.add(row);
    }
    var notices = new ArrayList<>(result.notices());
    notices.add(
        "Generated: "
            + result.generatedAt()
            + "; page: "
            + in.page()
            + "; matching groups: "
            + result.matchingGroups()
            + "; hasMore: "
            + result.hasMore()
            + ". Read subsequent pages before claiming all matches.");
    String scope =
        in.source()
            + "; "
            + in.from()
            + " to "
            + in.to()
            + "; order "
            + in.order()
            + "; "
            + result.basis();
    return new ToolResult(
        new TableWidgetSpec(
            UUID.randomUUID().toString(),
            "Source product rankings",
            scope,
            List.of(
                new Column("identity", "Source identity", null),
                new Column("name", "Product / modifier", null),
                new Column("signedUnits", "Signed units", null),
                new Column("revenue", result.basis() + " AUD", "currency"),
                new Column("observedDays", "Observed dates", null)),
            rows,
            null),
        notices,
        List.of(),
        List.of());
  }
}
