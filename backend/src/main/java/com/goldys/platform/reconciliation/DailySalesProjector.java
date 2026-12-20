package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.CanonicalDailySalesQuery;
import com.goldys.platform.canonical.DailySalesView;
import com.goldys.platform.canonical.DailySalesWriteLock;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.metrics.OperationalMetrics;
import io.micrometer.core.instrument.Timer;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DailySalesProjector {
  private static final String ENTITY_TYPE = "daily_sales";
  private static final String FIELD_KEY = "daily_sales";
  private static final Clock CLOCK = Clock.systemUTC();

  private final CanonicalDailySalesQuery dailySales;
  private final DailySalesOverrideRepository overrides;
  private final ResolutionRuleRepository rules;
  private final ResolvedDailySalesRepository resolved;
  private final ReconciliationExceptionRowRepository exceptions;
  private final OperationalMetrics metrics;
  private final DailySalesWriteLock writeLock;
  private final ExcludedSaleCategoryTotals excluded;
  private final VenueClock venueClock;

  public DailySalesProjector(
      CanonicalDailySalesQuery dailySales,
      DailySalesOverrideRepository overrides,
      ResolutionRuleRepository rules,
      ResolvedDailySalesRepository resolved,
      ReconciliationExceptionRowRepository exceptions,
      OperationalMetrics metrics,
      DailySalesWriteLock writeLock,
      ExcludedSaleCategoryTotals excluded,
      VenueClock venueClock) {
    this.excluded = excluded;
    this.venueClock = venueClock;
    this.dailySales = dailySales;
    this.overrides = overrides;
    this.rules = rules;
    this.resolved = resolved;
    this.exceptions = exceptions;
    this.metrics = metrics;
    this.writeLock = writeLock;
  }

  @Transactional
  public void recomputeAll() {
    writeLock.acquire();
    Timer.Sample sample = metrics.start();
    try {
      resolved.deleteAllInBatch();
      Set<LocalDate> dates = new LinkedHashSet<>();
      for (DailySalesView v : dailySales.currentDailySales()) {
        dates.add(v.tradingDate());
      }
      for (ReconciliationExceptionRow e :
          exceptions.findByEntityTypeOrderByTradingDateAsc(ENTITY_TYPE)) {
        dates.add(e.tradingDate());
      }
      recompute(dates);
    } finally {
      metrics.stopProjection(sample, ENTITY_TYPE);
    }
  }

  @Transactional
  public void recompute(LocalDate... dates) {
    writeLock.acquire();
    recompute(Set.of(dates));
  }

  private void recompute(Collection<LocalDate> dates) {
    if (dates.isEmpty()) {
      return;
    }
    Map<LocalDate, List<SourceTotal>> byDate = new HashMap<>();
    Map<LocalDate, ExcludedSaleCategoryTotals.Excluded> excludedByDate = excluded.forDates(dates);
    for (DailySalesView v : dailySales.currentDailySalesForDates(dates)) {
      if (!TradingDayCapture.afterDayEnded(v.tradingDate(), v.recordedAt(), venueClock.zone()))
        continue;
      byDate
          .computeIfAbsent(v.tradingDate(), k -> new ArrayList<>())
          .add(
              ExcludedSaleCategoryTotals.exclude(
                  new SourceTotal(
                      v.sourceSystem(), v.totalSales(), v.gstTotal(), v.netTotal(), v.recordedAt()),
                  excludedByDate.get(v.tradingDate())));
    }
    Map<LocalDate, String> overrideByDate = new HashMap<>();
    for (DailySalesOverride o : overrides.findCurrentByDates(dates)) {
      overrideByDate.put(o.tradingDate(), o.authoritativeSource());
    }
    Optional<ResolutionRule> rule = rules.findCurrent(ENTITY_TYPE, FIELD_KEY);

    Instant now = CLOCK.instant();
    Map<LocalDate, DailySalesResolver.Result> results = new HashMap<>();
    for (LocalDate date : dates) {
      DailySalesResolver.resolve(
              byDate.getOrDefault(date, List.of()),
              Optional.ofNullable(overrideByDate.get(date)),
              rule)
          .ifPresent(r -> results.put(date, r));
    }

    List<ResolvedDailySales> rows = new ArrayList<>();
    for (Map.Entry<LocalDate, DailySalesResolver.Result> e : results.entrySet()) {
      DailySalesResolver.Result r = e.getValue();
      rows.add(
          new ResolvedDailySales(
              e.getKey(),
              r.totalSales(),
              r.net(),
              r.gst(),
              r.resolutionType(),
              r.authoritativeSource(),
              r.hasConflict(),
              now,
              r.appliedTolerance()));
    }
    resolved.saveAll(rows);
    List<LocalDate> unresolved = dates.stream().filter(d -> !results.containsKey(d)).toList();
    if (!unresolved.isEmpty()) {
      resolved.deleteAllByIdInBatch(unresolved);
    }

    reconcileExceptions(dates, results, now);
  }

  private void reconcileExceptions(
      Collection<LocalDate> dates, Map<LocalDate, DailySalesResolver.Result> results, Instant now) {
    List<ReconciliationExceptionRow> existing =
        exceptions.findByEntityTypeAndTradingDateIn(ENTITY_TYPE, dates);
    Map<String, ReconciliationExceptionRow> byKey = new HashMap<>();
    for (ReconciliationExceptionRow e : existing) {
      byKey.put(e.entityKey(), e);
    }

    List<ReconciliationExceptionRow> toInsert = new ArrayList<>();
    List<ReconciliationExceptionRow> toDelete = new ArrayList<>();
    for (Map.Entry<LocalDate, DailySalesResolver.Result> e : results.entrySet()) {
      LocalDate date = e.getKey();
      DailySalesResolver.Result r = e.getValue();
      String key = date.toString();
      ReconciliationExceptionRow existingRow = byKey.remove(key);
      if (r.hasConflict()) {
        if (existingRow == null) {
          toInsert.add(
              new ReconciliationExceptionRow(
                  ENTITY_TYPE, key, FIELD_KEY, date, r.exceptionStatus(), now));
        } else if (!r.exceptionStatus().equals(existingRow.status())) {
          existingRow.changeStatus(r.exceptionStatus());
        }
      } else if (existingRow != null) {
        toDelete.add(existingRow);
      }
    }
    toDelete.addAll(byKey.values());
    exceptions.deleteAll(toDelete);
    exceptions.saveAll(toInsert);
  }
}
