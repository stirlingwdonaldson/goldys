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

@Service
public class LabourProjector {
  private static final Clock CLOCK = Clock.systemUTC();

  private final CanonicalLabourQuery labour;
  private final LabourOverrideRepository overrides;
  private final ResolvedLabourDayRepository resolved;
  private final LocalDate tandaCoverageStart;

  public LabourProjector(
      CanonicalLabourQuery labour,
      LabourOverrideRepository overrides,
      ResolvedLabourDayRepository resolved,
      @org.springframework.beans.factory.annotation.Value("${tanda.coverage-start:2026-11-23}")
          String tandaCoverageStart) {
    this.labour = labour;
    this.overrides = overrides;
    this.resolved = resolved;
    this.tandaCoverageStart = LocalDate.parse(tandaCoverageStart);
  }

  @Transactional
  public void recomputeAll() {
    resolved.deleteAllInBatch();
    LocalDate after = null;
    while (true) {
      List<LocalDate> dates = labour.currentDatesAfter(after);
      if (dates.isEmpty()) return;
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
      if ("TANDA".equals(v.sourceSystem()) && v.labourDate().isBefore(tandaCoverageStart)) continue;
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
                    now)
                .incomplete(m.incompleteShifts, m.incompleteRosters)
                .unapproved(m.unapprovedShifts, m.unapprovedHours.value()));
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
                    now)
                .incomplete(m.incompleteShifts, m.incompleteRosters)
                .unapproved(m.unapprovedShifts, m.unapprovedHours.value()));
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
    int incompleteShifts;
    int incompleteRosters;
    int unapprovedShifts;
    final Amount unapprovedHours = new Amount();

    void add(LabourView v) {
      sources.add(v.sourceSystem());
      if (v.awaitingApproval()) {
        unapprovedShifts++;
        unapprovedHours.add(v.actualHours());
      }
      switch (v.measure()) {
        case ROSTER -> {
          if (v.scheduledHours() == null || v.scheduledCost() == null) incompleteRosters++;
          scheduled.add(v.scheduledHours());
          scheduledCost.add(v.scheduledCost());
        }
        case WORKED -> {
          if (v.actualHours() == null || v.actualCost() == null) incompleteShifts++;
          actual.add(v.actualHours());
          actualCost.add(v.actualCost());
        }
        case LEAVE -> {
          if (v.actualCost() == null) incompleteShifts++;
          actualCost.add(v.actualCost());
        }
        case COMBINED -> {
          if (v.actualHours() == null || v.actualCost() == null) incompleteShifts++;
          scheduled.add(v.scheduledHours());
          scheduledCost.add(v.scheduledCost());
          actual.add(v.actualHours());
          actualCost.add(v.actualCost());
        }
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
    boolean known;

    void add(BigDecimal value) {
      if (value == null) return;
      known = true;
      total = total.add(value);
    }

    BigDecimal value() {
      return known ? total : null;
    }
  }
}
