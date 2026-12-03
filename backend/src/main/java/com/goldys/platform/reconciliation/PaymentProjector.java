package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.CanonicalPaymentQuery;
import com.goldys.platform.canonical.PaymentView;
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
public class PaymentProjector {
  private static final Clock CLOCK = Clock.systemUTC();

  private final ProjectionWriteLock writeLock;
  private final CanonicalPaymentQuery payments;
  private final ResolvedPaymentDayRepository resolved;

  public PaymentProjector(
      CanonicalPaymentQuery payments,
      ResolvedPaymentDayRepository resolved,
      ProjectionWriteLock writeLock) {
    this.payments = payments;
    this.resolved = resolved;
    this.writeLock = writeLock;
  }

  @Transactional
  public void recomputeAll() {
    writeLock.acquire(DatedProjectionQueue.Kind.PAYMENTS);
    resolved.deleteAllInBatch();
    Set<LocalDate> dates = new LinkedHashSet<>();
    for (PaymentView v : payments.currentPayments()) {
      dates.add(v.tradingDate());
    }
    project(dates);
  }

  @Transactional
  public void recompute(LocalDate... dates) {
    writeLock.acquire(DatedProjectionQueue.Kind.PAYMENTS);
    project(Set.of(dates));
  }

  private void project(Set<LocalDate> dates) {
    if (dates.isEmpty()) {
      return;
    }
    resolved.deleteByTradingDateIn(dates);

    Map<Key, Mutable> buckets = new HashMap<>();
    for (PaymentView v : payments.currentPaymentsForDates(dates)) {
      Key key = new Key(v.tradingDate(), Nulls.valueIfBlank(v.paymentTypeName(), "Unspecified"));
      buckets.computeIfAbsent(key, k -> new Mutable()).add(v);
    }

    Instant now = CLOCK.instant();
    List<ResolvedPaymentDay> rows = new ArrayList<>();
    for (Map.Entry<Key, Mutable> e : buckets.entrySet()) {
      Key key = e.getKey();
      Mutable m = e.getValue();
      rows.add(
          new ResolvedPaymentDay(
              key.date(),
              key.type(),
              m.amount,
              m.tip,
              m.count,
              "single",
              "LIGHTSPEED",
              false,
              now));
    }
    resolved.saveAll(rows);
  }

  private record Key(LocalDate date, String type) {}

  private static final class Mutable {
    BigDecimal amount = BigDecimal.ZERO;
    BigDecimal tip = BigDecimal.ZERO;
    long count = 0;

    void add(PaymentView v) {
      amount = amount.add(Nulls.zeroIfNull(v.amount()));
      tip = tip.add(Nulls.zeroIfNull(v.tip()));
      count += v.paymentCount();
    }
  }
}
