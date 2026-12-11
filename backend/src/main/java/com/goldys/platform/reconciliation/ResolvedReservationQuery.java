package com.goldys.platform.reconciliation;

import com.goldys.platform.config.VenueClock;
import com.goldys.platform.semantic.CoversMetric;
import com.goldys.platform.semantic.Period;
import com.goldys.platform.semantic.PeriodComparison;
import com.goldys.platform.semantic.ProjectionReadinessQuery;
import com.goldys.platform.semantic.ReservationMetricsQuery;
import com.goldys.platform.semantic.ReservationSummary;
import com.goldys.platform.semantic.ServicePeriodCovers;
import com.goldys.platform.semantic.SourceCaptureQuery;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class ResolvedReservationQuery implements ReservationMetricsQuery {
  private static final int SCALE = 4;
  private static final String OPENTABLE = "OPENTABLE";

  private final ProjectionReadinessQuery readiness;

  private final ResolvedReservationDayRepository repository;
  private final SourceCaptureQuery captures;
  private final ZoneId zone;

  public ResolvedReservationQuery(
      ResolvedReservationDayRepository repository,
      ProjectionReadinessQuery readiness,
      SourceCaptureQuery captures,
      VenueClock venueClock) {
    this.repository = repository;
    this.readiness = readiness;
    this.captures = captures;
    this.zone = venueClock.zone();
  }

  @Override
  public List<CoversMetric> dailyCovers(LocalDate from, LocalDate to) {
    Map<LocalDate, Total> byDate = new LinkedHashMap<>();
    for (ResolvedReservationDay r : rows(from, to)) {
      Total t = byDate.computeIfAbsent(r.tradingDate(), k -> new Total(r.authoritativeSource()));
      t.covers += r.covers();
      t.hasConflict |= r.hasConflict();
      t.allOverridden &= overridden(r);
    }
    LocalDate settled = outcomesSettledThrough();
    return byDate.entrySet().stream()
        .map(
            e ->
                new CoversMetric(
                    e.getKey(),
                    settled(e.getKey(), settled) || e.getValue().allOverridden
                        ? Long.valueOf(e.getValue().covers)
                        : null,
                    e.getValue().source,
                    e.getValue().hasConflict))
        .toList();
  }

  @Override
  public Optional<ReservationSummary> summary(LocalDate date) {
    List<ResolvedReservationDay> rows = rows(date, date);
    if (rows.isEmpty()) {
      return Optional.empty();
    }
    return Optional.of(summarize(date, rows, outcomesSettledThrough()));
  }

  @Override
  public List<ReservationSummary> dailySummaries(LocalDate from, LocalDate to) {
    Map<LocalDate, List<ResolvedReservationDay>> byDate = new LinkedHashMap<>();
    for (ResolvedReservationDay r : rows(from, to)) {
      byDate.computeIfAbsent(r.tradingDate(), k -> new ArrayList<>()).add(r);
    }
    LocalDate settled = outcomesSettledThrough();
    return byDate.entrySet().stream()
        .map(e -> summarize(e.getKey(), e.getValue(), settled))
        .toList();
  }

  @Override
  public List<ServicePeriodCovers> coversByServicePeriod(LocalDate from, LocalDate to) {
    LocalDate settled = outcomesSettledThrough();
    return rows(from, to).stream()
        .sorted(
            Comparator.comparing(ResolvedReservationDay::tradingDate)
                .thenComparingInt(r -> periodRank(r.servicePeriod())))
        .map(
            r ->
                new ServicePeriodCovers(
                    r.tradingDate(),
                    r.servicePeriod(),
                    settled(r.tradingDate(), settled) || overridden(r)
                        ? Long.valueOf(r.covers())
                        : null))
        .toList();
  }

  private static int periodRank(String period) {
    return "LUNCH".equals(period) ? 0 : 1;
  }

  @Override
  public PeriodComparison comparePeriods(Period a, Period b) {
    long coversA = sumCovers(a.from(), a.to());
    long coversB = sumCovers(b.from(), b.to());
    LocalDate settled = outcomesSettledThrough();
    if (!settled(a.to(), settled) || !settled(b.to(), settled)) {
      throw new IllegalStateException(
          "Reservation outcomes after " + settled + " have not been captured from OpenTable");
    }
    return new PeriodComparison(coversA, coversB, ratioDelta(coversB - coversA, coversA));
  }

  @Override
  public Optional<BigDecimal> noShowRate(LocalDate from, LocalDate to) {
    List<ResolvedReservationDay> rows = rows(from, to);
    if (!settled(to, outcomesSettledThrough())) {
      return Optional.empty();
    }
    long bookings = 0, noShows = 0;
    for (ResolvedReservationDay r : rows) {
      bookings += r.bookings() - r.cancelled() - r.walkIns();
      noShows += r.noShows();
    }
    return Optional.ofNullable(ratio(noShows, bookings));
  }

  @Override
  public Optional<BigDecimal> bookingToCoverConversion(LocalDate from, LocalDate to) {
    List<ResolvedReservationDay> rows = rows(from, to);
    if (!settled(to, outcomesSettledThrough())) {
      return Optional.empty();
    }
    long bookings = 0, attended = 0;
    for (ResolvedReservationDay r : rows) {
      bookings += r.bookings();
      attended += r.attended();
    }
    return Optional.ofNullable(ratio(attended, bookings));
  }

  private long sumCovers(LocalDate from, LocalDate to) {
    long total = 0;
    for (ResolvedReservationDay r : rows(from, to)) {
      total += r.covers();
    }
    return total;
  }

  private List<ResolvedReservationDay> rows(LocalDate from, LocalDate to) {
    readiness.requirePublished(ProjectionReadinessQuery.Kind.RESERVATIONS, from, to);
    return repository.findByTradingDateBetweenOrderByTradingDateAscServicePeriodAsc(from, to);
  }

  private LocalDate outcomesSettledThrough() {
    return captures
        .lastSuccessfulCapture(OPENTABLE, SourceCaptureQuery.OPENTABLE_RESERVATION_CONNECTORS)
        .map(at -> LocalDate.ofInstant(at, zone).minusDays(1))
        .orElse(LocalDate.MIN);
  }

  private static boolean settled(LocalDate date, LocalDate settledThrough) {
    return !date.isAfter(settledThrough);
  }

  private static ReservationSummary summarize(
      LocalDate date, List<ResolvedReservationDay> rows, LocalDate settledThrough) {
    long bookings = 0, attended = 0, covers = 0, cancelled = 0, noShows = 0, walkIns = 0;
    long bookedCovers = 0;
    for (ResolvedReservationDay r : rows) {
      bookings += r.bookings();
      attended += r.attended();
      covers += r.covers();
      cancelled += r.cancelled();
      noShows += r.noShows();
      walkIns += r.walkIns();
      bookedCovers += r.bookedCovers();
    }
    ReservationSummary summary =
        new ReservationSummary(
            date,
            bookings,
            attended,
            covers,
            cancelled,
            noShows,
            walkIns,
            bookedCovers,
            ratio(covers, attended),
            ratio(noShows, bookings - cancelled - walkIns),
            ratio(attended, bookings));
    if (settled(date, settledThrough)) {
      return summary;
    }
    return summary.withOutcomesMissing(
        rows.stream().allMatch(ResolvedReservationQuery::overridden) ? covers : null);
  }

  private static boolean overridden(ResolvedReservationDay row) {
    return "override".equals(row.resolutionType());
  }

  private static BigDecimal ratio(long numerator, long denominator) {
    if (denominator == 0) {
      return null;
    }
    return BigDecimal.valueOf(numerator)
        .divide(BigDecimal.valueOf(denominator), SCALE, RoundingMode.HALF_UP);
  }

  private static BigDecimal ratioDelta(long delta, long base) {
    if (base == 0) {
      return null;
    }
    return BigDecimal.valueOf(delta).divide(BigDecimal.valueOf(base), SCALE, RoundingMode.HALF_UP);
  }

  private static final class Total {
    long covers;
    boolean hasConflict;
    boolean allOverridden = true;
    String source;

    Total(String source) {
      this.source = source;
    }
  }
}
