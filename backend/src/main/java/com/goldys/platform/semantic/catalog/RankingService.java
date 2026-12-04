package com.goldys.platform.semantic.catalog;

import com.goldys.platform.semantic.LabourMetric;
import com.goldys.platform.semantic.LabourMetricsQuery;
import com.goldys.platform.semantic.ProductMetricsQuery;
import com.goldys.platform.semantic.ProductRanking;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Component;

@Component
public class RankingService {
  private final ProductMetricsQuery products;
  private final LabourMetricsQuery labour;

  public RankingService(ProductMetricsQuery products, LabourMetricsQuery labour) {
    this.products = products;
    this.labour = labour;
  }

  public RankedListResult rank(MetricId metric, Dimension dimension, TimeRange range, int limit) {
    MetricExecutionLimits.validateRange(range);
    if (limit <= 0) {
      throw new IllegalArgumentException("limit must be positive");
    }
    if (limit > 100) {
      throw new IllegalArgumentException("limit must not exceed 100");
    }
    if (metric == MetricId.PRODUCT_SALES_AMOUNT && dimension == Dimension.PRODUCT) {
      return productRank(range, limit);
    }
    if ((metric == MetricId.LABOUR_COST
            || metric == MetricId.LABOUR_ACTUAL_HOURS
            || metric == MetricId.LABOUR_SCHEDULED_HOURS)
        && dimension == Dimension.DEPARTMENT) {
      return labourRank(metric, range, limit);
    }
    throw new IllegalArgumentException(
        "no ranked read for metric " + metric.value() + " by " + dimension);
  }

  private RankedListResult productRank(TimeRange range, int limit) {
    ProductRanking ranking = products.qualifiedTopSellers(range.from(), range.to(), limit);
    List<MetricRankedItem> items =
        ranking.items().stream()
            .map(
                t ->
                    new MetricRankedItem(
                        t.productName(), t.amount(), t.quantitySold(), t.hasConflict()))
            .toList();
    return new RankedListResult(
        MetricId.PRODUCT_SALES_AMOUNT,
        items,
        ranking.notices(),
        new MetricProvenance(
                MetricId.PRODUCT_SALES_AMOUNT,
                "1",
                range,
                TimeGrain.DAY,
                "product_sales",
                null,
                ranking.coverage().missingDates(),
                "1")
            .withCoverage(ranking.coverage()));
  }

  private RankedListResult labourRank(MetricId metric, TimeRange range, int limit) {
    Map<String, BigDecimal> totals = new LinkedHashMap<>();
    Set<String> departments = new HashSet<>();
    Set<String> conflicts = new HashSet<>();
    Set<LocalDate> received = new HashSet<>();
    Set<LocalDate> unresolved = new HashSet<>();
    for (LabourMetric m : labour.dailyLabour(range.from(), range.to())) {
      departments.add(m.department());
      received.add(m.date());
      if (m.hasConflict()) conflicts.add(m.department());
      BigDecimal v = pick(metric, m);
      if (v == null) unresolved.add(m.date());
      if (v != null) {
        totals.merge(m.department(), v, BigDecimal::add);
      }
    }
    List<MetricRankedItem> items =
        totals.entrySet().stream()
            .sorted(
                Map.Entry.<String, BigDecimal>comparingByValue()
                    .reversed()
                    .thenComparing(Map.Entry.comparingByKey()))
            .limit(limit)
            .map(
                e ->
                    new MetricRankedItem(
                        e.getKey(), e.getValue(), null, conflicts.contains(e.getKey())))
            .toList();
    List<LocalDate> dates = range.from().datesUntil(range.to().plusDays(1)).toList();
    MetricCoverage coverage =
        new MetricCoverage(
            range.from(),
            range.to(),
            dates.stream().filter(d -> received.contains(d) && !unresolved.contains(d)).toList(),
            dates.stream().filter(unresolved::contains).toList(),
            dates.stream().filter(d -> !received.contains(d)).toList());
    List<String> notices = new ArrayList<>(coverage.notices());
    notices.add("Ranked by known labour observations; full-period ranking unverified.");
    notices.add("An absent department row does not imply zero labour.");
    int excluded = departments.size() - totals.size();
    if (excluded > 0)
      notices.add(excluded + " department(s) excluded from ranking: metric unavailable.");
    return new RankedListResult(
        metric,
        items,
        notices,
        new MetricProvenance(
                metric, "1", range, TimeGrain.DAY, "labour", null, coverage.missingDates(), "1")
            .withCoverage(coverage));
  }

  private static BigDecimal pick(MetricId metric, LabourMetric m) {
    return switch (metric) {
      case LABOUR_COST -> m.actualCost();
      case LABOUR_ACTUAL_HOURS -> m.actualHours();
      case LABOUR_SCHEDULED_HOURS -> m.scheduledHours();
      default -> throw new IllegalArgumentException("Not a labour metric: " + metric);
    };
  }
}
