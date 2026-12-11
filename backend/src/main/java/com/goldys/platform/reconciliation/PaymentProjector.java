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
import java.util.HashSet;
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
  private final PrepaidPaymentDates prepaid;

  public PaymentProjector(
      CanonicalPaymentQuery payments,
      ResolvedPaymentDayRepository resolved,
      ProjectionWriteLock writeLock,
      PrepaidPaymentDates prepaid) {
    this.payments = payments;
    this.resolved = resolved;
    this.writeLock = writeLock;
    this.prepaid = prepaid;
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

  private void project(Set<LocalDate> requested) {
    if (requested.isEmpty()) {
      return;
    }
    List<PrepaidPaymentDates.Moved> moved = prepaid.moved();
    Set<LocalDate> dates = linkedDates(requested, moved);
    resolved.deleteByTradingDateIn(dates);

    Map<Key, Mutable> buckets = new HashMap<>();
    for (PaymentView v : payments.currentPaymentsForDates(dates)) {
      bucket(buckets, v.tradingDate(), v.paymentTypeName())
          .add(v.amount(), v.tip(), v.paymentCount(), 1);
    }
    for (PrepaidPaymentDates.Moved m : moved) {
      if (!dates.contains(m.createdDate())) continue;
      bucket(buckets, m.createdDate(), m.paymentTypeName())
          .add(m.amount().negate(), m.tip().negate(), -m.paymentCount(), -1);
      bucket(buckets, m.closedDate(), m.paymentTypeName())
          .add(m.amount(), m.tip(), m.paymentCount(), 1);
    }

    Instant now = CLOCK.instant();
    List<ResolvedPaymentDay> rows = new ArrayList<>();
    for (Map.Entry<Key, Mutable> e : buckets.entrySet()) {
      Key key = e.getKey();
      Mutable m = e.getValue();
      if (m.rows == 0) continue;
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

  static Set<LocalDate> linkedDates(
      Set<LocalDate> requested, List<PrepaidPaymentDates.Moved> moved) {
    Set<LocalDate> dates = new HashSet<>(requested);
    boolean grew = true;
    while (grew) {
      grew = false;
      for (PrepaidPaymentDates.Moved m : moved) {
        if (dates.contains(m.createdDate()) || dates.contains(m.closedDate())) {
          grew |= dates.add(m.createdDate());
          grew |= dates.add(m.closedDate());
        }
      }
    }
    return dates;
  }

  private static Mutable bucket(Map<Key, Mutable> buckets, LocalDate date, String type) {
    return buckets.computeIfAbsent(
        new Key(date, Nulls.valueIfBlank(type, "Unspecified")), k -> new Mutable());
  }

  private record Key(LocalDate date, String type) {}

  private static final class Mutable {
    BigDecimal amount = BigDecimal.ZERO;
    BigDecimal tip = BigDecimal.ZERO;
    long count = 0;
    int rows = 0;

    void add(BigDecimal paid, BigDecimal tipped, int payments, int rowDelta) {
      amount = amount.add(MissingValues.require(paid, "payment amount"));
      tip = tip.add(MissingValues.require(tipped, "payment tip"));
      count += payments;
      rows += rowDelta;
    }
  }
}
