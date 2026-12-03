package com.goldys.platform.config;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class VenueClockTest {

  private static final ZoneId MELBOURNE = ZoneId.of("Australia/Melbourne");

  @Test
  void todayIsVenueDateAcrossMidnightUtc() {
    VenueClock clock = VenueClock.fixed(MELBOURNE, Instant.parse("2026-10-12T22:30:00Z"));

    assertEquals(LocalDate.of(2026, 10, 13), clock.today());
  }

  @Test
  void todayIsStillThePreviousDayBeforeMidnightUtc() {
    VenueClock clock = VenueClock.fixed(MELBOURNE, Instant.parse("2026-10-12T12:00:00Z"));

    assertEquals(LocalDate.of(2026, 10, 12), clock.today());
  }

  @Test
  void exposesTheZone() {
    VenueClock clock = VenueClock.fixed(MELBOURNE, Instant.parse("2026-10-12T22:30:00Z"));

    assertEquals(MELBOURNE, clock.zone());
    assertEquals(MELBOURNE, clock.clock().getZone());
  }

  @Test
  void salesCutoffIncludesThirtyMinutesAfterClosingAndSundayMorning() {
    VenueClock clock = VenueClock.system(MELBOURNE);
    assertEquals(
        LocalDate.of(2026, 10, 16), clock.salesTradingDate(Instant.parse("2026-10-16T14:00:00Z")));
    assertEquals(
        LocalDate.of(2026, 10, 16), clock.salesTradingDate(Instant.parse("2026-10-16T15:00:00Z")));
    assertEquals(
        LocalDate.of(2026, 10, 17), clock.salesTradingDate(Instant.parse("2026-10-17T14:00:00Z")));
  }

  @ParameterizedTest
  @CsvSource({
    "MONDAY,15:00,01:30,true,02:00",
    "TUESDAY,15:00,01:30,true,02:00",
    "WEDNESDAY,15:00,01:30,true,02:00",
    "THURSDAY,15:00,01:30,true,02:00",
    "FRIDAY,12:00,01:30,true,02:00",
    "SATURDAY,12:00,01:30,true,02:00",
    "SUNDAY,12:00,23:00,false,23:30"
  })
  void regularHoursIncludePaymentGrace(
      DayOfWeek day, LocalTime opens, LocalTime closes, boolean nextDay, LocalTime cutoff) {
    var hours = VenueClock.system(MELBOURNE).tradingHours(day);
    assertEquals(opens, hours.opensAt());
    assertEquals(closes, hours.closesAt());
    assertEquals(nextDay, hours.closesNextDay());
    var openingDate = LocalDate.of(2026, 11, 30).plusDays(day.getValue() - 1);
    var paymentCutoff = hours.paymentCutoff(openingDate, MELBOURNE).atZone(MELBOURNE);
    assertEquals(cutoff, paymentCutoff.toLocalTime());
    assertEquals(openingDate.plusDays(nextDay ? 1 : 0), paymentCutoff.toLocalDate());
  }

  @ParameterizedTest
  @CsvSource({
    "2026-11-28T14:30:00Z,2026-11-28",
    "2026-11-28T14:59:59Z,2026-11-28",
    "2026-11-28T15:00:00Z,2026-11-28",
    "2026-11-28T15:00:00.000000001Z,2026-11-29",
    "2026-11-29T12:00:00Z,2026-11-29",
    "2026-11-29T12:30:00Z,2026-11-29",
    "2026-11-29T13:00:00Z,2026-11-30",
    "2026-11-29T14:30:00Z,2026-11-30",
    "2026-11-30T04:00:00Z,2026-11-30",
    "2026-12-04T01:00:00Z,2026-12-04",
    "2026-07-04T16:00:00Z,2026-07-04",
    "2026-07-04T16:00:01Z,2026-07-05",
    "2026-04-04T15:00:00Z,2026-04-04",
    "2026-04-04T16:00:00Z,2026-04-05",
    "2026-10-03T16:00:00Z,2026-10-03",
    "2026-10-03T16:00:01Z,2026-10-04"
  })
  void attributesPaymentsUsingLocalClosingAndGrace(Instant paymentAt, LocalDate tradingDate) {
    assertEquals(tradingDate, VenueClock.system(MELBOURNE).salesTradingDate(paymentAt));
  }

  @Test
  void tradingAttributionUsesLocalTimeAcrossDstWithoutChangingOccurrence() {
    VenueClock clock = VenueClock.system(MELBOURNE);
    Instant beforeDstJump = Instant.parse("2026-10-03T15:30:00Z");
    Instant afterDstJump = Instant.parse("2026-10-03T16:00:01Z");
    assertEquals(LocalDate.of(2026, 10, 3), clock.salesTradingDate(beforeDstJump));
    assertEquals(LocalDate.of(2026, 10, 4), clock.salesTradingDate(afterDstJump));
  }
}
