package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.CanonicalSaleItemQuery;
import com.goldys.platform.canonical.SaleItemView;
import com.goldys.platform.util.Nulls;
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
public class SaleItemProjector {
  private static final Clock CLOCK = Clock.systemUTC();

  private final ProjectionWriteLock writeLock;
  private final CanonicalSaleItemQuery saleItems;
  private final ResolvedSaleItemDayRepository resolved;

  public SaleItemProjector(
      CanonicalSaleItemQuery saleItems,
      ResolvedSaleItemDayRepository resolved,
      ProjectionWriteLock writeLock) {
    this.saleItems = saleItems;
    this.resolved = resolved;
    this.writeLock = writeLock;
  }

  @Transactional
  public void recomputeAll() {
    writeLock.acquire(DatedProjectionQueue.Kind.SALE_ITEMS);
    resolved.deleteAllInBatch();
    Set<LocalDate> dates = new LinkedHashSet<>();
    for (SaleItemView v : saleItems.currentSaleItems()) {
      dates.add(v.tradingDate());
    }
    project(dates);
  }

  @Transactional
  public void recompute(LocalDate... dates) {
    writeLock.acquire(DatedProjectionQueue.Kind.SALE_ITEMS);
    project(Set.of(dates));
  }

  private void project(Set<LocalDate> dates) {
    if (dates.isEmpty()) {
      return;
    }
    resolved.deleteByTradingDateIn(dates);

    Map<Key, Mutable> buckets = new HashMap<>();
    for (SaleItemView v : saleItems.currentSaleItemsForDates(dates)) {
      Key key = new Key(v.tradingDate(), Nulls.valueIfBlank(v.categoryName(), "Uncategorised"));
      buckets.computeIfAbsent(key, k -> new Mutable()).add(v);
    }

    Instant now = CLOCK.instant();
    List<ResolvedSaleItemDay> rows = new ArrayList<>();
    for (Map.Entry<Key, Mutable> e : buckets.entrySet()) {
      Key key = e.getKey();
      Mutable m = e.getValue();
      rows.add(
          new ResolvedSaleItemDay(
              key.date(),
              key.category(),
              m.quantity,
              m.amount,
              "single",
              "LIGHTSPEED",
              false,
              now));
    }
    resolved.saveAll(rows);
  }

  private record Key(LocalDate date, String category) {}

  private static final class Mutable {
    BigDecimal quantity = BigDecimal.ZERO;
    BigDecimal amount = BigDecimal.ZERO;

    void add(SaleItemView v) {
      quantity = quantity.add(MissingValues.require(v.quantitySold(), "sale-item quantity"));
      amount = amount.add(MissingValues.require(v.amount(), "sale-item amount"));
    }
  }
}
