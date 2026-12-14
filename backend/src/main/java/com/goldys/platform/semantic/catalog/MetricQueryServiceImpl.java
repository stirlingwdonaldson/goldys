package com.goldys.platform.semantic.catalog;

import com.goldys.platform.semantic.TrustQuery;
import java.time.Clock;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MetricQueryServiceImpl implements MetricQueryService {
  private final MetricCatalog catalog;
  private final Map<MetricId, MetricExecutor> executors;
  private final TrustQuery trustQuery;
  private final Clock venueClock;

  public MetricQueryServiceImpl(
      MetricCatalog catalog,
      List<MetricExecutor> executors,
      TrustQuery trustQuery,
      @Qualifier("venueCalendarClock") Clock venueClock) {
    this.catalog = catalog;
    this.trustQuery = trustQuery;
    this.venueClock = venueClock;
    Map<MetricId, MetricExecutor> byId = new HashMap<>();
    for (MetricExecutor executor : executors) {
      for (MetricId id : executor.ids()) {
        byId.put(id, executor);
      }
    }
    this.executors = Map.copyOf(byId);
  }

  @Override
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public MetricResult query(MetricQuery query) {
    Objects.requireNonNull(query, "query");
    Objects.requireNonNull(query.metric(), "metric");
    MetricDefinition definition = catalog.definition(query.metric());
    catalog.validateQuery(query);
    MetricExecutor executor = executors.get(query.metric());
    if (executor == null) {
      throw new IllegalArgumentException("No executor for metric: " + query.metric());
    }
    MetricResult result = excludeOpenTradingDays(executor.evaluate(query));
    MetricProvenance enriched =
        result.provenance().withTrust(trustQuery.trustFor(query.metric(), query.range()));
    MetricResult enrichedResult = result.withProvenance(enriched);
    if (enrichedResult instanceof TimeSeriesResult series && !definition.notes().isEmpty()) {
      List<String> notices = new java.util.ArrayList<>(series.notices());
      notices.addAll(definition.notes());
      return new TimeSeriesResult(series.metric(), series.series(), List.copyOf(notices), enriched);
    }
    return enrichedResult;
  }

  /**
   * Today (and any future day in the range) has not closed yet, so a missing record for it is
   * expected rather than a data gap. shortcut: uses the venue calendar date, so between midnight
   * and the ~02:00 close the previous trading day can still be flagged; upgrade to the venue's
   * trading-hours cutoff if that shows up in practice.
   */
  private MetricResult excludeOpenTradingDays(MetricResult result) {
    MetricCoverage coverage = result.provenance().coverage();
    if (coverage == null) return result;
    LocalDate open = LocalDate.now(venueClock);
    MetricCoverage trimmed = coverage.excludingAbsentFrom(open);
    if (trimmed == coverage) return result;
    List<String> stale = coverage.notices();
    List<String> notices = new java.util.ArrayList<>(trimmed.notices());
    result.notices().stream().filter(n -> !stale.contains(n)).forEach(notices::add);
    MetricProvenance provenance =
        result
            .provenance()
            .withCoverage(trimmed)
            .withMissingPeriods(
                result.provenance().missingPeriods().stream()
                    .filter(d -> d.isBefore(open) || !coverage.absentDates().contains(d))
                    .toList());
    return result.withNotices(notices).withProvenance(provenance);
  }
}
