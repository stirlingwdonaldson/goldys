package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ReservationSummary(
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
    BigDecimal bookingToCoverConversion) {}
