package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.DeletedSaleDay;
import com.goldys.platform.semantic.DeletedSaleMetricsQuery;
import com.goldys.platform.semantic.ProjectionReadinessQuery;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class ResolvedDeletedSaleQuery implements DeletedSaleMetricsQuery {
  private final ProjectionReadinessQuery readiness;

  private final ResolvedDeletedSaleDayRepository repository;

  public ResolvedDeletedSaleQuery(
      ResolvedDeletedSaleDayRepository repository, ProjectionReadinessQuery readiness) {
    this.repository = repository;
    this.readiness = readiness;
  }

  @Override
  public List<DeletedSaleDay> dailyTotals(LocalDate from, LocalDate to) {
    readiness.requirePublished(ProjectionReadinessQuery.Kind.DELETED_SALES, from, to);
    return repository.findByTradingDateBetweenOrderByTradingDateAsc(from, to).stream()
        .map(
            r ->
                new DeletedSaleDay(
                    r.tradingDate(),
                    r.deletedCount(),
                    r.totalIncTax(),
                    r.totalTax(),
                    r.hasConflict()))
        .toList();
  }
}
