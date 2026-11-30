package com.goldys.platform.config;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.Objects;

/**
 * The venue's single time zone and a clock fixed to it.
 *
 * <p>Business dates — "today", the CTB scheduled cron, reservation trading dates, dashboard
 * template ranges — must be evaluated in the venue zone, not UTC (the backend Docker image sets no
 * {@code TZ}). Inject this component and call {@link #today()} (or {@link #clock()} with {@code
 * LocalDate.now(clock)}) instead of the bare {@link LocalDate#now()}, which is UTC.
 *
 * <p>The zone is {@code app.venue.timezone}, defaulting to {@code Australia/Melbourne}; override it
 * (and {@code opentable.timezone}, which defaults to it) if the venue ever changes. The bean is
 * declared in {@link VenueClockConfig}.
 */
public final class VenueClock {
  private static final int PAYMENT_GRACE_MINUTES = 30;
  private final ZoneId zone;
  private final Clock clock;

  private VenueClock(ZoneId zone, Clock clock) {
    this.zone = Objects.requireNonNull(zone, "zone");
    this.clock = Objects.requireNonNull(clock, "clock");
  }

  /** A clock fixed to a given zone's system clock, for tests that only need the zone. */
  public static VenueClock system(ZoneId zone) {
    return new VenueClock(zone, Clock.system(zone));
  }

  /** A clock pinned to a fixed instant in a zone, for deterministic tests. */
  public static VenueClock fixed(ZoneId zone, Instant instant) {
    return new VenueClock(zone, Clock.fixed(instant, zone));
  }

  public ZoneId zone() {
    return zone;
  }

  public Clock clock() {
    return clock;
  }

  /** The venue-local date at the current (or fixed) instant. */
  public LocalDate today() {
    return LocalDate.now(clock);
  }

  /** Owner-confirmed regular hours in venue-local time, indexed by the day of opening. */
  public TradingHours tradingHours(DayOfWeek day) {
    return switch (day) {
      case MONDAY, TUESDAY, WEDNESDAY, THURSDAY ->
          new TradingHours(LocalTime.of(15, 0), LocalTime.of(1, 30));
      case FRIDAY, SATURDAY -> new TradingHours(LocalTime.NOON, LocalTime.of(1, 30));
      case SUNDAY -> new TradingHours(LocalTime.NOON, LocalTime.of(23, 0));
    };
  }

  public record TradingHours(LocalTime opensAt, LocalTime closesAt) {
    public TradingHours {
      Objects.requireNonNull(opensAt, "opensAt");
      Objects.requireNonNull(closesAt, "closesAt");
    }

    public boolean closesNextDay() {
      return closesAt.isBefore(opensAt);
    }

    /** Resolve closing first, then add elapsed minutes so grace remains correct across DST. */
    public Instant paymentCutoff(LocalDate openingDate, ZoneId zone) {
      return openingDate
          .plusDays(closesNextDay() ? 1 : 0)
          .atTime(closesAt)
          .atZone(zone)
          .plusMinutes(PAYMENT_GRACE_MINUTES)
          .toInstant();
    }
  }

  /**
   * Attribute sales/payments through closing plus 30 minutes (inclusive) to the opening day.
   * Outside that overnight window retain the local calendar date; never discard a payment or apply
   * this rule to date-only aggregates. Sunday closes before midnight, so Monday has no carryover.
   */
  public LocalDate salesTradingDate(Instant closedAt) {
    var local = closedAt.atZone(zone);
    var previousDate = local.toLocalDate().minusDays(1);
    var previousHours = tradingHours(previousDate.getDayOfWeek());
    return previousHours.closesNextDay()
            && !closedAt.isAfter(previousHours.paymentCutoff(previousDate, zone))
        ? previousDate
        : local.toLocalDate();
  }
}
