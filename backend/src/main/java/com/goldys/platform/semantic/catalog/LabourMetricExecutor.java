package com.goldys.platform.semantic.catalog;

import com.goldys.platform.semantic.LabourMetric;
import com.goldys.platform.semantic.LabourMetricsQuery;
import com.goldys.platform.semantic.PendingLabour;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import org.springframework.stereotype.Component;

@Component
public class LabourMetricExecutor implements MetricExecutor {
  private final LabourMetricsQuery labour;
  private final MetricCatalog catalog;

  public LabourMetricExecutor(LabourMetricsQuery labour, MetricCatalog catalog) {
    this.labour = labour;
    this.catalog = catalog;
  }

  @Override
  public Set<MetricId> ids() {
    return Set.of(
        MetricId.LABOUR_SCHEDULED_HOURS, MetricId.LABOUR_ACTUAL_HOURS, MetricId.LABOUR_COST);
  }

  @Override
  public MetricResult evaluate(MetricQuery query) {
    Function<LabourMetric, BigDecimal> pick =
        switch (query.metric()) {
          case LABOUR_SCHEDULED_HOURS -> LabourMetric::scheduledHours;
          case LABOUR_ACTUAL_HOURS -> LabourMetric::actualHours;
          case LABOUR_COST -> LabourMetric::actualCost;
          default -> throw new IllegalArgumentException("Not a labour metric: " + query.metric());
        };

    boolean rosters = query.metric() == MetricId.LABOUR_SCHEDULED_HOURS;
    Map<LocalDate, BigDecimal> byDay = new LinkedHashMap<>();
    int incomplete = 0;
    for (LabourMetric m : labour.dailyLabour(query.range().from(), query.range().to())) {
      incomplete += rosters ? m.incompleteRosters() : m.incompleteShifts();
      BigDecimal v = pick.apply(m);
      if (v == null) byDay.putIfAbsent(m.date(), null);
      else byDay.merge(m.date(), v, BigDecimal::add);
    }
    GrainAggregator.Bucket bucket =
        GrainAggregator.sum(byDay, query.range().from(), query.range().to(), query.grain());

    MetricDefinition definition = catalog.definition(query.metric());
    MetricProvenance provenance =
        new MetricProvenance(
                query.metric(),
                definition.version(),
                query.range(),
                query.grain(),
                definition.sourceDomain(),
                null,
                bucket.missingDays(),
                definition.version())
            .withCoverage(bucket.coverage());

    var notices = new java.util.ArrayList<>(bucket.coverage().notices());
    if (incomplete > 0)
      notices.add(
          "Known totals: "
              + incomplete
              + (rosters
                  ? " roster(s) with no finish time or cost are not included"
                  : " shift(s) with no start, clock-off or cost are not included"));
    if (!rosters)
      awaitingApproval(labour.pendingLabour(query.range().from(), query.range().to()))
          .ifPresent(notices::add);
    return new TimeSeriesResult(
        query.metric(),
        List.of(new MetricSeries(null, bucket.points())),
        List.copyOf(notices),
        provenance);
  }

  private static Optional<String> awaitingApproval(List<PendingLabour> pending) {
    int shifts = pending.stream().mapToInt(PendingLabour::shifts).sum();
    if (shifts == 0) return Optional.empty();
    BigDecimal hours =
        pending.stream()
            .map(PendingLabour::hours)
            .filter(Objects::nonNull)
            .reduce(BigDecimal.ZERO, BigDecimal::add)
            .setScale(1, RoundingMode.HALF_UP);
    return Optional.of(
        shifts
            + " shift(s) awaiting approval in Tanda ("
            + hours.toPlainString()
            + " h) are not included");
  }
}
