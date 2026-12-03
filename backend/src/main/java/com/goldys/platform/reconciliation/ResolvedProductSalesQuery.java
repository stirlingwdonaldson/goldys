package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.ProductMetricsQuery;
import com.goldys.platform.semantic.ProductRanking;
import com.goldys.platform.semantic.ProductSalesMetric;
import com.goldys.platform.semantic.TopSeller;
import com.goldys.platform.semantic.catalog.Calendar;
import com.goldys.platform.semantic.catalog.MetricCoverage;
import com.goldys.platform.semantic.catalog.TimeRange;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Service;

@Service
public class ResolvedProductSalesQuery implements ProductMetricsQuery {
  private final ResolvedProductSalesRepository repository;

  public ResolvedProductSalesQuery(ResolvedProductSalesRepository repository) {
    this.repository = repository;
  }

  @Override
  @org.springframework.transaction.annotation.Transactional(
      readOnly = true,
      isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
  public ProductRanking qualifiedTopSellers(LocalDate from, LocalDate to, int limit) {
    new TimeRange(from, to, Calendar.CALENDAR);
    if (limit <= 0) throw new IllegalArgumentException("limit must be positive");
    if (limit > 100) throw new IllegalArgumentException("limit must not exceed 100");
    com.goldys.platform.semantic.catalog.MetricExecutionLimits.validateRange(
        new TimeRange(from, to, Calendar.CALENDAR));
    var daily = repository.dailyTotals(from, to);
    Set<LocalDate> received = new HashSet<>();
    Set<LocalDate> unresolved = new HashSet<>();
    for (var day : daily) {
      received.add(day.getTradingDate());
      if (day.getAmount() == null) unresolved.add(day.getTradingDate());
    }
    List<TopSeller> out =
        repository
            .productTotals(from, to, org.springframework.data.domain.PageRequest.of(0, limit))
            .stream()
            .map(
                row ->
                    new TopSeller(
                        row.getName(), row.getQuantity(), row.getAmount(), row.getConflict()))
            .toList();
    List<LocalDate> dates = from.datesUntil(to.plusDays(1)).toList();
    MetricCoverage coverage =
        new MetricCoverage(
            from,
            to,
            dates.stream().filter(d -> received.contains(d) && !unresolved.contains(d)).toList(),
            dates.stream().filter(unresolved::contains).toList(),
            dates.stream().filter(d -> !received.contains(d)).toList());
    List<String> notices = new ArrayList<>(coverage.notices());
    notices.add("Ranked by known sales; full-period ranking unverified.");
    notices.add(
        "An absent product row does not imply zero sales; product identity remains name-based and revenue tax basis is source-qualified.");
    long excluded = repository.unavailableProducts(from, to);
    if (excluded > 0)
      notices.add(excluded + " product(s) excluded from ranking: revenue unavailable.");
    return new ProductRanking(out, coverage, notices);
  }

  @Override
  public long productCount(LocalDate from, LocalDate to) {
    com.goldys.platform.semantic.catalog.MetricExecutionLimits.validateRange(
        new TimeRange(from, to, Calendar.CALENDAR));
    return repository.productCount(from, to);
  }

  @Override
  public List<ProductSalesMetric> dailyTotals(LocalDate from, LocalDate to) {
    com.goldys.platform.semantic.catalog.MetricExecutionLimits.validateRange(
        new TimeRange(from, to, Calendar.CALENDAR));
    return repository.dailyTotals(from, to).stream()
        .map(
            row ->
                new ProductSalesMetric(
                    row.getTradingDate(),
                    null,
                    row.getQuantity(),
                    row.getAmount(),
                    null,
                    row.getConflict()))
        .toList();
  }

  @Override
  public List<ProductSalesMetric> productSales(LocalDate from, LocalDate to) {
    return repository.findBoundedByTradingDate(from, to).stream().map(this::toMetric).toList();
  }

  @Override
  public Optional<ProductSalesMetric> productSales(LocalDate date, String productName) {
    return repository.findByTradingDateAndProductNameKey(date, productName).map(this::toMetric);
  }

  @Override
  public long openConflicts() {
    return repository.countByHasConflictTrue();
  }

  private ProductSalesMetric toMetric(ResolvedProductSales r) {
    return new ProductSalesMetric(
        r.tradingDate(),
        r.productNameKey(),
        r.quantitySold(),
        r.amount(),
        r.authoritativeSource(),
        r.hasConflict());
  }
}
