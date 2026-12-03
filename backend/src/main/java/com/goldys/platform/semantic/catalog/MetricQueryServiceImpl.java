package com.goldys.platform.semantic.catalog;

import com.goldys.platform.semantic.TrustQuery;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MetricQueryServiceImpl implements MetricQueryService {
  private final MetricCatalog catalog;
  private final Map<MetricId, MetricExecutor> executors;
  private final TrustQuery trustQuery;

  public MetricQueryServiceImpl(
      MetricCatalog catalog, List<MetricExecutor> executors, TrustQuery trustQuery) {
    this.catalog = catalog;
    this.trustQuery = trustQuery;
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
    MetricResult result = executor.evaluate(query);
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
}
