package com.goldys.platform.reconciliation;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

interface ResolvedSaleItemDayRepository
    extends JpaRepository<ResolvedSaleItemDay, ResolvedSaleItemDay.Id> {

  List<ResolvedSaleItemDay> findByTradingDateBetweenOrderByTradingDateAscCategoryNameAsc(
      LocalDate from, LocalDate to, org.springframework.data.domain.Pageable pageable);

  default List<ResolvedSaleItemDay> findByTradingDateBetweenOrderByTradingDateAscCategoryNameAsc(
      LocalDate from, LocalDate to) {
    com.goldys.platform.semantic.catalog.MetricExecutionLimits.validateRange(
        new com.goldys.platform.semantic.catalog.TimeRange(
            from, to, com.goldys.platform.semantic.catalog.Calendar.CALENDAR));
    return com.goldys.platform.semantic.catalog.MetricExecutionLimits.boundedRows(
        findByTradingDateBetweenOrderByTradingDateAscCategoryNameAsc(
            from,
            to,
            org.springframework.data.domain.PageRequest.of(
                0, com.goldys.platform.semantic.catalog.MetricExecutionLimits.MAX_INPUT_ROWS + 1)));
  }

  void deleteByTradingDateIn(Collection<LocalDate> dates);
}
