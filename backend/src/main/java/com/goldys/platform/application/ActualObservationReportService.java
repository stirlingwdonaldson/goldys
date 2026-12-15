package com.goldys.platform.application;

import com.goldys.platform.auth.*;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.semantic.catalog.*;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ActualObservationReportService {
  private static final List<MetricId> METRICS =
      List.of(
          MetricId.SALES_NET,
          MetricId.SALES_GST,
          MetricId.SALES_GROSS,
          MetricId.PAYMENTS_AMOUNT,
          MetricId.INVENTORY_PURCHASES);
  private final MetricQueryService metrics;
  private final MetricCatalog catalog;
  private final PermissionService permissions;
  private final VenueClock clock;
  private final ReportCache cache;

  public ActualObservationReportService(
      MetricQueryService metrics,
      MetricCatalog catalog,
      PermissionService permissions,
      VenueClock clock,
      ReportCache cache) {
    this.metrics = metrics;
    this.catalog = catalog;
    this.permissions = permissions;
    this.clock = clock;
    this.cache = cache;
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public ActualObservationReport report(UserRole role, LocalDate from, LocalDate to) {
    validate(from, to);
    requireReadable(role);
    return compute(from, to);
  }

  /**
   * Report screen path: permissions are checked on every request, then the role-independent result
   * is served from the report cache (at most the configured refresh interval old).
   */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public ActualObservationReport cachedReport(UserRole role, LocalDate from, LocalDate to) {
    validate(from, to);
    requireReadable(role);
    return cache.get(
        ReportCache.ACTUAL_OBSERVATIONS,
        cacheKey(from, to),
        ActualObservationReport.class,
        () -> compute(from, to));
  }

  /** Recomputes the screen's default window (the last 30 days) so first loads hit the cache. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public void refreshDefaultCache() {
    LocalDate to = clock.today(), from = to.minusDays(DEFAULT_DAYS - 1);
    cache.put(ReportCache.ACTUAL_OBSERVATIONS, cacheKey(from, to), compute(from, to));
  }

  static final int DEFAULT_DAYS = 30;

  // The venue date is part of the key: the "includes today" notice depends on it.
  private String cacheKey(LocalDate from, LocalDate to) {
    return from + ":" + to + ":" + clock.today();
  }

  private static void validate(LocalDate from, LocalDate to) {
    if (from == null
        || to == null
        || to.isBefore(from)
        || ChronoUnit.DAYS.between(from, to) >= 366) {
      throw new IllegalArgumentException(
          "Select an inclusive range of 1–366 days; review longer history in separate windows");
    }
  }

  private void requireReadable(UserRole role) {
    for (var metric : METRICS)
      for (String resource : catalog.requiredPermissions(metric))
        permissions.require(role, new ResourceKey(resource), PermissionAction.READ);
  }

  private ActualObservationReport compute(LocalDate from, LocalDate to) {
    var range = new TimeRange(from, to, com.goldys.platform.semantic.catalog.Calendar.CALENDAR);
    var rows = new ArrayList<ActualObservationReport.Row>();
    for (var metric : METRICS) {
      String label =
          switch (metric) {
            case SALES_NET -> "Sales excluding evidenced GST";
            case SALES_GST -> "Evidenced GST";
            case SALES_GROSS -> "Sales including GST";
            case PAYMENTS_AMOUNT -> "Recorded payments (not additional sales)";
            case INVENTORY_PURCHASES -> "Invoice purchases (not COGS)";
            default -> throw new IllegalStateException("Unsupported actual observation");
          };
      rows.add(
          new ActualObservationReport.Row(
              label,
              catalog.definition(metric).unit(),
              query(metric, range, TimeGrain.DAY),
              query(metric, range, TimeGrain.TOTAL)));
    }
    var notices = new ArrayList<String>();
    notices.add(
        "Live qualified observations, not an issued report. Refresh may change this result; CSV retains the exact selected response.");
    notices.add(
        "Known subtotals only. Missing or unresolved dates are not zero; observed calendar dates do not certify trading or source completeness.");
    notices.add(
        "Each row retains its own source and date basis. Source-supplied dates are preserved; payments and purchases are distinct from revenue and consumed cost.");
    notices.add(
        "Longer history requires separate windows of at most 366 days. No targets, accounting ratios, stock balances or issued versions are supplied.");
    if (!to.isBefore(clock.today()))
      notices.add("Range includes today or future dates; source records may still be arriving.");
    return new ActualObservationReport(
        "actual-observations",
        "1",
        "LIVE_QUALIFIED",
        from,
        to,
        clock.clock().instant(),
        clock.zone().getId(),
        notices,
        rows);
  }

  private TimeSeriesResult query(MetricId metric, TimeRange range, TimeGrain grain) {
    return (TimeSeriesResult) metrics.query(new MetricQuery(metric, range, grain, Set.of(), null));
  }
}
