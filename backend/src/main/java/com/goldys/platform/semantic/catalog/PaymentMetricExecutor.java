package com.goldys.platform.semantic.catalog;

import com.goldys.platform.semantic.PaymentImportQualification;
import com.goldys.platform.semantic.PaymentMetricsQuery;
import com.goldys.platform.semantic.PaymentMix;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import org.springframework.stereotype.Component;

@Component
public class PaymentMetricExecutor implements MetricExecutor {
  private final PaymentMetricsQuery payments;
  private final MetricCatalog catalog;
  private final PaymentImportQualification qualification;

  public PaymentMetricExecutor(
      PaymentMetricsQuery payments,
      MetricCatalog catalog,
      PaymentImportQualification qualification) {
    this.payments = payments;
    this.catalog = catalog;
    this.qualification = qualification;
  }

  @Override
  public Set<MetricId> ids() {
    return Set.of(MetricId.PAYMENTS_AMOUNT, MetricId.PAYMENTS_TIP);
  }

  @Override
  public MetricResult evaluate(MetricQuery query) {
    Function<PaymentMix, BigDecimal> pick =
        switch (query.metric()) {
          case PAYMENTS_AMOUNT -> PaymentMix::amount;
          case PAYMENTS_TIP -> PaymentMix::tip;
          default -> throw new IllegalArgumentException("Not a payment metric: " + query.metric());
        };

    var before = qualification.qualification(query.range().from(), query.range().to());
    Map<LocalDate, BigDecimal> byDay = new LinkedHashMap<>();
    for (PaymentMix m : payments.dailyMix(query.range().from(), query.range().to())) {
      byDay.merge(m.tradingDate(), pick.apply(m), BigDecimal::add);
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
    var after = qualification.qualification(query.range().from(), query.range().to());

    notices.addAll((before.unresolvedRows() > 0 ? before : after).notices());
    return new TimeSeriesResult(
        query.metric(), List.of(new MetricSeries(null, bucket.points())), notices, provenance);
  }
}
