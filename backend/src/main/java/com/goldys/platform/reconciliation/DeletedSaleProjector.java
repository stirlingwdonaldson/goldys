package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.CanonicalDeletedSaleQuery;
import com.goldys.platform.canonical.DeletedSaleView;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DeletedSaleProjector {
  private static final Clock CLOCK = Clock.systemUTC();

  private final ProjectionWriteLock writeLock;
  private final CanonicalDeletedSaleQuery deletedSales;
  private final ResolvedDeletedSaleDayRepository resolved;

  public DeletedSaleProjector(
      CanonicalDeletedSaleQuery deletedSales,
      ResolvedDeletedSaleDayRepository resolved,
      ProjectionWriteLock writeLock) {
    this.deletedSales = deletedSales;
    this.resolved = resolved;
    this.writeLock = writeLock;
  }

  @Transactional
  public void recomputeAll() {
    writeLock.acquire(DatedProjectionQueue.Kind.DELETED_SALES);
    resolved.deleteAllInBatch();
    Set<LocalDate> dates = new LinkedHashSet<>();
    for (DeletedSaleView v : deletedSales.currentDeletedSales()) {
      dates.add(v.tradingDate());
    }
    project(dates);
  }

  @Transactional
  public void recompute(LocalDate... dates) {
    writeLock.acquire(DatedProjectionQueue.Kind.DELETED_SALES);
    project(Set.of(dates));
  }

  private void project(Set<LocalDate> dates) {
    if (dates.isEmpty()) {
      return;
    }
    resolved.deleteByTradingDateIn(dates);

    Map<LocalDate, Mutable> buckets = new HashMap<>();
    for (DeletedSaleView v : deletedSales.currentDeletedSalesForDates(dates)) {
      buckets.computeIfAbsent(v.tradingDate(), k -> new Mutable()).add(v);
    }

    Instant now = CLOCK.instant();
    List<ResolvedDeletedSaleDay> rows = new ArrayList<>();
    for (Map.Entry<LocalDate, Mutable> e : buckets.entrySet()) {
      Mutable m = e.getValue();
      rows.add(
          new ResolvedDeletedSaleDay(
              e.getKey(), m.count, m.totalIncTax, m.totalTax, "single", "LIGHTSPEED", false, now));
    }
    resolved.saveAll(rows);
  }

  private static final class Mutable {
    long count = 0;
    BigDecimal totalIncTax = BigDecimal.ZERO;
    BigDecimal totalTax = BigDecimal.ZERO;

    void add(DeletedSaleView v) {
      count++;
      totalIncTax = totalIncTax.add(MissingValues.require(v.totalIncTax(), "deleted-sale total"));
      totalTax = totalTax.add(MissingValues.require(v.totalTax(), "deleted-sale tax"));
    }
  }
}
