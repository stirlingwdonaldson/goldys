package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.CanonicalLabourQuery;
import com.goldys.platform.canonical.LabourView;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Maintains the labour read model ({@code resolved_labour_day}) from canonical labour facts and
 * manual overrides.
 *
 * <p>Labour is single-source (Tanda, with retained legacy observations), so there is no
 * multi-source conflict; the projector sums hours/cost per day × department and applies any manual
 * override. Cost is null-propagating: if any entry in a day/department has an unknown cost, the
 * day's cost is unknown.
 */
@Service
public class LabourProjector {
  private static final Clock CLOCK = Clock.systemUTC();

  private final CanonicalLabourQuery labour;
  private final LabourOverrideRepository overrides;
  private final ResolvedLabourDayRepository resolved;

  public LabourProjector(
      CanonicalLabourQuery labour,
      LabourOverrideRepository overrides,
      ResolvedLabourDayRepository resolved) {
    this.labour = labour;
    this.overrides = overrides;
    this.resolved = resolved;
  }

  @Transactional
  public void recomputeAll() {
    resolved.deleteAllInBatch();
    LocalDate after = null;
    while (true) {
      List<LocalDate> dates = labour.currentDatesAfter(after);
      if (dates.isEmpty()) return;
      // The fact budget belongs to one day, not the venue's lifetime history.
      for (LocalDate date : dates) project(Set.of(date));
      after = dates.getLast();
    }
  }

  @Transactional
  public void recompute(LocalDate... dates) {
    for (LocalDate date : Set.of(dates)) project(Set.of(date));
  }

  private void project(Set<LocalDate> dates) {
    if (dates.isEmpty()) {
      return;
    }
    resolved.deleteByTradingDateIn(dates);

    Map<Key, Mutable> buckets = new HashMap<>();
    for (LabourView v : labour.currentLabourForDates(dates)) {
      buckets.computeIfAbsent(new Key(v.labourDate(), v.department()), k -> new Mutable()).add(v);
    }

    Map<Key, BigDecimal> overrideByKey = new HashMap<>();
    for (LabourOverride o : overrides.findAllCurrent()) {
      if (o.overriddenActualHours() != null) {
        overrideByKey.put(new Key(o.tradingDate(), o.department()), o.overriddenActualHours());
      }
    }

    Instant now = CLOCK.instant();
    List<ResolvedLabourDay> rows = new ArrayList<>();
    for (Map.Entry<Key, Mutable> e : buckets.entrySet()) {
      Key key = e.getKey();
      Mutable m = e.getValue();
      BigDecimal overridden = overrideByKey.get(key);
      if (overridden != null) {
        rows.add(
            new ResolvedLabourDay(
                key.date(),
                key.department(),
                m.scheduledHours(),
                overridden,
                m.scheduledCost(),
                m.actualCost(),
                "override",
                "manual",
                false,
                now));
      } else {
        rows.add(
            new ResolvedLabourDay(
                key.date(),
                key.department(),
                m.scheduledHours(),
                m.actualHours(),
                m.scheduledCost(),
                m.actualCost(),
                "single",
                String.join(",", m.sources),
                false,
                now));
      }
    }
    resolved.saveAll(rows);
  }

  private record Key(LocalDate date, String department) {}

  private static final class Mutable {
    final Amount scheduled = new Amount();
    final Amount actual = new Amount();
    final Amount scheduledCost = new Amount();
    final Amount actualCost = new Amount();
    final Set<String> sources = new java.util.TreeSet<>();

    void add(LabourView v) {
      sources.add(v.sourceSystem());
      if (v.measure() != com.goldys.platform.canonical.LabourMeasure.WORKED) {
        scheduled.add(v.scheduledHours());
        scheduledCost.add(v.scheduledCost());
      }
      if (v.measure() != com.goldys.platform.canonical.LabourMeasure.ROSTER) {
        actual.add(v.actualHours());
        actualCost.add(v.actualCost());
      }
    }

    BigDecimal scheduledHours() {
      return scheduled.value();
    }

    BigDecimal actualHours() {
      return actual.value();
    }

    BigDecimal scheduledCost() {
      return scheduledCost.value();
    }

    BigDecimal actualCost() {
      return actualCost.value();
    }
  }

  private static final class Amount {
    BigDecimal total = BigDecimal.ZERO;
    boolean seen;
    boolean unknown;

    void add(BigDecimal value) {
      seen = true;
      if (value == null) unknown = true;
      else total = total.add(value);
    }

    BigDecimal value() {
      return !seen || unknown ? null : total;
    }
  }
}
