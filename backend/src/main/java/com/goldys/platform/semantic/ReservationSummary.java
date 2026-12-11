package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ReservationSummary(
    LocalDate date,
    long bookings,
    Long attended,
    Long covers,
    long cancelled,
    Long noShows,
    Long walkIns,
    long bookedCovers,
    long expectedBookings,
    BigDecimal avgPartySize,
    BigDecimal noShowRate,
    BigDecimal bookingToCoverConversion) {

  public ReservationSummary(
      LocalDate date,
      long bookings,
      long attended,
      long covers,
      long cancelled,
      long noShows,
      long walkIns,
      long bookedCovers,
      BigDecimal avgPartySize,
      BigDecimal noShowRate,
      BigDecimal bookingToCoverConversion) {
    this(
        date,
        bookings,
        Long.valueOf(attended),
        Long.valueOf(covers),
        cancelled,
        Long.valueOf(noShows),
        Long.valueOf(walkIns),
        bookedCovers,
        bookings - cancelled - walkIns,
        avgPartySize,
        noShowRate,
        bookingToCoverConversion);
  }

  public ReservationSummary withOutcomesMissing() {
    return withOutcomesMissing(null);
  }

  public ReservationSummary withOutcomesMissing(Long overriddenCovers) {
    return new ReservationSummary(
        date,
        bookings,
        null,
        overriddenCovers,
        cancelled,
        null,
        null,
        bookedCovers,
        expectedBookings,
        null,
        null,
        null);
  }
}
