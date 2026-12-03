package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.PaymentMetricsQuery;
import com.goldys.platform.semantic.PaymentMix;
import com.goldys.platform.semantic.ProjectionReadinessQuery;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class ResolvedPaymentQuery implements PaymentMetricsQuery {
  private final ProjectionReadinessQuery readiness;

  private final ResolvedPaymentDayRepository repository;

  public ResolvedPaymentQuery(
      ResolvedPaymentDayRepository repository, ProjectionReadinessQuery readiness) {
    this.repository = repository;
    this.readiness = readiness;
  }

  @Override
  public List<PaymentMix> dailyMix(LocalDate from, LocalDate to) {
    readiness.requirePublished(ProjectionReadinessQuery.Kind.PAYMENTS, from, to);
    return repository
        .findByTradingDateBetweenOrderByTradingDateAscPaymentTypeNameAsc(from, to)
        .stream()
        .map(
            r ->
                new PaymentMix(
                    r.tradingDate(),
                    r.paymentTypeName(),
                    r.amount(),
                    r.tip(),
                    r.paymentCount(),
                    r.hasConflict()))
        .toList();
  }
}
