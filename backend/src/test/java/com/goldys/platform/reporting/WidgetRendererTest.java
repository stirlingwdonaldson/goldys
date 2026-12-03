package com.goldys.platform.reporting;

import static org.assertj.core.api.Assertions.*;

import com.goldys.platform.semantic.catalog.*;
import com.goldys.platform.widget.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class WidgetRendererTest {
  private final WidgetRenderer renderer = new WidgetRenderer(new MetricCatalog());

  private static TimeSeriesResult ts(MetricId id, BigDecimal v) {
    return new TimeSeriesResult(
        id,
        List.of(new MetricSeries(null, List.of(new MetricPoint(LocalDate.of(2026, 9, 13), v)))),
        List.of(),
        new MetricProvenance(
            id,
            "1",
            new TimeRange(LocalDate.of(2026, 9, 13), LocalDate.of(2026, 9, 13), Calendar.CALENDAR),
            TimeGrain.DAY,
            "x",
            java.time.Instant.EPOCH,
            List.of(),
            "1"));
  }

  @Test
  void stockSnapshotsCannotBeAddedByStatOrTablePresentation() {
    var day = LocalDate.of(2026, 9, 13);
    var snapshot = ts(MetricId.INVENTORY_STOCK_ON_HAND, BigDecimal.TEN);
    var result =
        new TimeSeriesResult(
            snapshot.metric(),
            List.of(
                new MetricSeries(
                    null,
                    List.of(
                        new MetricPoint(day, BigDecimal.TEN),
                        new MetricPoint(day.plusDays(1), BigDecimal.TEN)))),
            List.of(),
            snapshot.provenance());
    for (String type : List.of("stat", "table")) {
      assertThatThrownBy(() -> renderer.render("stock", type, List.of(result)))
          .isInstanceOf(IllegalArgumentException.class)
          .hasMessageContaining("no supported TOTAL");
      assertThatThrownBy(
              () ->
                  renderer.render(
                      "stock",
                      type,
                      List.of(ts(MetricId.INVENTORY_PURCHASES, BigDecimal.ONE), result)))
          .isInstanceOf(IllegalArgumentException.class)
          .hasMessageContaining("no supported TOTAL");
    }
    assertThat(renderer.render("stock", "time-series", List.of(result)))
        .isInstanceOf(TimeSeriesWidgetSpec.class);
  }

  @Test
  void rankedProductAmountsAndQuantitiesCarryTheirOwnUnits() {
    var result =
        new RankedListResult(
            MetricId.PRODUCT_SALES_AMOUNT,
            List.of(
                new MetricRankedItem(
                    "Beer", new BigDecimal("2002.00"), new BigDecimal("182"), false)),
            List.of(),
            ts(MetricId.PRODUCT_SALES_AMOUNT, BigDecimal.ZERO).provenance());
    var widget = (RankedListWidgetSpec) renderer.render("ranked", "ranked-list", List.of(result));
    assertThat(widget.items().getFirst().primary()).isEqualTo("2002.00 AUD");
    assertThat(widget.items().getFirst().secondary()).isEqualTo("182 units");
    assertThat(widget.description()).contains("total product sales amount", "quantity sold");
  }

  @Test
  void rendersSingleMetricAsTimeSeries() {
    WidgetSpec spec =
        renderer.render(
            "w1", "time-series", List.of(ts(MetricId.SALES_GROSS, new BigDecimal("100"))));
    assertThat(spec).isInstanceOf(TimeSeriesWidgetSpec.class);
    assertThat(((TimeSeriesWidgetSpec) spec).series()).hasSize(1);
  }

  @Test
  void rendersCompositeAsTableWithOneColumnPerMetric() {
    WidgetSpec spec =
        renderer.render(
            "w1",
            "table",
            List.of(
                ts(MetricId.INVENTORY_PURCHASES, new BigDecimal("10")),
                ts(MetricId.INVENTORY_WASTAGE, new BigDecimal("2"))));
    assertThat(spec).isInstanceOf(TableWidgetSpec.class);
    assertThat(((TableWidgetSpec) spec).columns()).hasSize(2);
  }

  @Test
  void overlappingMetricsAndRepeatedPeriodsRetainDistinctKeysAndValues() {
    var results =
        List.<MetricResult>of(
            ts(MetricId.SALES_GROSS, new BigDecimal("110")),
            ts(MetricId.SALES_NET, new BigDecimal("100")),
            ts(MetricId.SALES_GROSS, null));
    var chart = (TimeSeriesWidgetSpec) renderer.render("w", "time-series", results);
    assertThat(chart.series()).extracting(Series::key).doesNotHaveDuplicates();
    assertThat(chart.series()).extracting(Series::label).doesNotHaveDuplicates();
    assertThat(chart.series())
        .extracting(s -> s.points().getFirst().y())
        .containsExactly(new BigDecimal("110"), new BigDecimal("100"), null);
    var table = (TableWidgetSpec) renderer.render("w", "table", results);
    assertThat(table.columns()).extracting(Column::key).doesNotHaveDuplicates();
    assertThat(table.rows().getFirst())
        .hasSize(3)
        .containsValue(new BigDecimal("110"))
        .containsValue(new BigDecimal("100"))
        .containsValue(null);
  }

  @Test
  void genericRepeatedMetricsUseNeutralRolesEvenWhenFirstOccurrenceIsNotFirst() {
    var result =
        (TimeSeriesWidgetSpec)
            renderer.render(
                "w",
                "time-series",
                List.of(
                    ts(MetricId.SALES_GROSS, BigDecimal.ONE),
                    ts(MetricId.SALES_NET, BigDecimal.ONE),
                    ts(MetricId.SALES_NET, BigDecimal.TEN)));
    assertThat(result.series())
        .extracting(Series::label)
        .allMatch(label -> !label.contains("current") && !label.contains("reference"))
        .doesNotHaveDuplicates();
  }

  @Test
  void dimensionIdentitiesRemainStableWhenGroupedResultsAreReordered() {
    var base = ts(MetricId.PRODUCT_SALES_AMOUNT, BigDecimal.ONE);
    var first = new MetricSeries("Beer.a", base.series().getFirst().points());
    var second = new MetricSeries("Beer[a]", base.series().getFirst().points());
    var a =
        new TimeSeriesResult(base.metric(), List.of(first, second), List.of(), base.provenance());
    var b =
        new TimeSeriesResult(base.metric(), List.of(second, first), List.of(), base.provenance());
    var fixed = ts(MetricId.SALES_GROSS, BigDecimal.ONE);
    var before = (TimeSeriesWidgetSpec) renderer.render("w", "time-series", List.of(fixed, a));
    var after = (TimeSeriesWidgetSpec) renderer.render("w", "time-series", List.of(fixed, b));
    assertThat(before.series().get(1).key()).isEqualTo(after.series().get(2).key());
    assertThat(before.series().get(2).key()).isEqualTo(after.series().get(1).key());
    assertThat(before.series()).extracting(Series::key).doesNotHaveDuplicates();
  }

  @Test
  void rejectsUnsupportedRenderType() {
    assertThatThrownBy(
            () ->
                renderer.render(
                    "w1", "ranked-list", List.of(ts(MetricId.SALES_GROSS, new BigDecimal("1")))))
        .isInstanceOf(IllegalArgumentException.class);
  }
}
