package com.goldys.platform.config;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.Objects;

public final class VenueClock {
  private static final int PAYMENT_GRACE_MINUTES = 30;
  private final ZoneId zone;
  private final Clock clock;

  private VenueClock(ZoneId zone, Clock clock) {
    this.zone = Objects.requireNonNull(zone, "zone");
    this.clock = Objects.requireNonNull(clock, "clock");
  }

  public static VenueClock system(ZoneId zone) {
    return new VenueClock(zone, Clock.system(zone));
  }

  public static VenueClock fixed(ZoneId zone, Instant instant) {
    return new VenueClock(zone, Clock.fixed(instant, zone));
  }

  public ZoneId zone() {
    return zone;
  }

  public Clock clock() {
    return clock;
  }

  public LocalDate today() {
    return LocalDate.now(clock);
  }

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

    public Instant paymentCutoff(LocalDate openingDate, ZoneId zone) {
      return openingDate
          .plusDays(closesNextDay() ? 1 : 0)
          .atTime(closesAt)
          .atZone(zone)
          .plusMinutes(PAYMENT_GRACE_MINUTES)
          .toInstant();
    }
  }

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
