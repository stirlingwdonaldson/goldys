package com.goldys.platform.reporting;

import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.semantic.catalog.Calendar;
import com.goldys.platform.semantic.catalog.Comparison;
import com.goldys.platform.semantic.catalog.ComparisonService;
import com.goldys.platform.semantic.catalog.MetricCatalog;
import com.goldys.platform.semantic.catalog.MetricPoint;
import com.goldys.platform.semantic.catalog.MetricQuery;
import com.goldys.platform.semantic.catalog.MetricQueryService;
import com.goldys.platform.semantic.catalog.MetricResult;
import com.goldys.platform.semantic.catalog.MetricSeries;
import com.goldys.platform.semantic.catalog.TimeGrain;
import com.goldys.platform.semantic.catalog.TimeRange;
import com.goldys.platform.semantic.catalog.TimeSeriesResult;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Component;

@Component
public class CompareMetricPeriodsTool extends MetricReportingTool {
  private final ComparisonService comparisons;
  private final MetricCatalog catalog;

  public CompareMetricPeriodsTool(
      MetricQueryService metrics,
      WidgetRenderer renderer,
      ComparisonService comparisons,
      MetricCatalog catalog) {
    super(metrics, renderer);
    this.comparisons = comparisons;
    this.catalog = catalog;
  }

  @Override
  public ToolId id() {
    return ToolId.COMPARE_METRIC_PERIODS;
  }

  @Override
  public String name() {
    return "compare_metric_periods";
  }

  @Override
  public String description() {
    return "Compare a metric between a current date range and a reference period (previous day/week, "
        + "same period last year, rolling windows), returning both series and the percentage delta. "
        + "Each current/reference range must fit 3661 inclusive days, including expanded rolling windows. "
        + "For an inline line graph comparing weekdays across two weeks, use grain DAY, "
        + "comparison PREVIOUS_WEEK and the newer week's startDate/endDate (Monday to Friday "
        + "for Mon–Fri). This returns two date-labelled lines on a shared weekday axis. "
        + "Use this tool for comparison graphs in chat; no dashboard draft is needed.";
  }

  @Override
  public Class<? extends ToolInput> inputType() {
    return CompareMetricPeriodsInput.class;
  }

  @Override
  public ResourceKey resource() {
    return new ResourceKey("conversational.chat");
  }

  @Override
  protected String renderType(List<MetricResult> results) {
    var current = results.get(0).provenance();
    var reference = results.get(1).provenance();
    long days = current.range().to().toEpochDay() - current.range().from().toEpochDay() + 1;
    if (current.grain() == TimeGrain.DAY
        && reference.grain() == TimeGrain.DAY
        && days <= 7
        && current.range().from().minusWeeks(1).equals(reference.range().from())
        && current.range().to().minusWeeks(1).equals(reference.range().to())) {
      return "weekday-comparison";
    }
    return "bar-chart";
  }

  @Override
  protected List<String> additionalNotices(List<MetricQuery> queries, List<MetricResult> results) {
    if (results.size() == 2) {
      return List.of(
          "Period summary and delta unavailable: "
              + queries.getFirst().metric().value()
              + " has no supported TOTAL aggregation. Chart observations are shown unchanged.");
    }
    BigDecimal delta =
        ComparisonService.deltaPercent(
            totalOf((TimeSeriesResult) results.get(2)), totalOf((TimeSeriesResult) results.get(3)));
    return List.of(
        "vs "
            + queries.get(0).comparison()
            + (delta == null
                ? ""
                : ": " + delta.movePointRight(2).setScale(1, RoundingMode.HALF_UP) + "%"));
  }

  @Override
  public List<MetricQuery> toMetricQueries(ToolInput input) {
    CompareMetricPeriodsInput in = require(input);
    if (in.comparison() == Comparison.BUDGET || in.comparison() == Comparison.FORECAST) {
      throw new IllegalArgumentException("no data source yet for " + in.comparison());
    }
    MetricQuery current = currentQuery(in);
    MetricQuery reference =
        new MetricQuery(
            in.metric(), comparisons.referenceRange(current), in.grain(), Set.of(), null);
    return catalog.definition(in.metric()).allowedGrains().contains(TimeGrain.TOTAL)
        ? List.of(current, reference, summary(current), summary(reference))
        : List.of(current, reference);
  }

  @Override
  protected com.goldys.platform.widget.WidgetSpec renderWidget(
      String id, List<MetricResult> results) {
    return renderer.renderPeriodComparison(id, renderType(results), results);
  }

  @Override
  protected List<MetricResult> presentationResults(List<MetricResult> results) {
    return results.subList(0, 2);
  }

  private static MetricQuery summary(MetricQuery query) {
    return new MetricQuery(query.metric(), query.range(), TimeGrain.TOTAL, Set.of(), null);
  }

  private static MetricQuery currentQuery(CompareMetricPeriodsInput in) {
    return new MetricQuery(
        in.metric(),
        new TimeRange(in.startDate(), in.endDate(), Calendar.CALENDAR),
        in.grain(),
        Set.of(),
        in.comparison());
  }

  private static CompareMetricPeriodsInput require(ToolInput input) {
    if (!(input instanceof CompareMetricPeriodsInput in)) {
      throw new IllegalArgumentException(
          "Expected CompareMetricPeriodsInput, got " + input.getClass().getSimpleName());
    }
    return in;
  }

  private static BigDecimal totalOf(TimeSeriesResult ts) {
    BigDecimal total = BigDecimal.ZERO;
    boolean any = false;
    for (MetricSeries s : ts.series()) {
      for (MetricPoint p : s.points()) {
        if (p.value() != null) {
          total = total.add(p.value());
          any = true;
        }
      }
    }
    return any ? total : null;
  }
}
