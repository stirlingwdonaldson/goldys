package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.ProjectionReadinessQuery;
import com.goldys.platform.semantic.SaleItemMetricsQuery;
import com.goldys.platform.semantic.SaleItemMix;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class ResolvedSaleItemQuery implements SaleItemMetricsQuery {
  private final ProjectionReadinessQuery readiness;

  private final ResolvedSaleItemDayRepository repository;

  public ResolvedSaleItemQuery(
      ResolvedSaleItemDayRepository repository, ProjectionReadinessQuery readiness) {
    this.repository = repository;
    this.readiness = readiness;
  }

  @Override
  public List<SaleItemMix> dailyByCategory(LocalDate from, LocalDate to) {
    readiness.requirePublished(ProjectionReadinessQuery.Kind.SALE_ITEMS, from, to);
    return repository
        .findByTradingDateBetweenOrderByTradingDateAscCategoryNameAsc(from, to)
        .stream()
        .map(
            r ->
                new SaleItemMix(
                    r.tradingDate(), r.categoryName(), r.quantity(), r.amount(), r.hasConflict()))
        .toList();
  }
}
