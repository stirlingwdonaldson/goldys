package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.ReservationView;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Collection;

final class BookingPickup {
  static final int MAX_LEAD = 60;

  private BookingPickup() {}

  static long[] asOfBooks(LocalDate tradingDate, Collection<ReservationView> views, ZoneId zone) {
    long[] book = new long[MAX_LEAD + 1];
    for (ReservationView v : views) {
      if ("WALK_IN".equals(v.status()) || v.createdAt() == null) continue;
      boolean cancelled = "CANCELLED".equals(v.status());
      if (cancelled && v.cancelledAt() == null) continue;
      long createdLead = leadOf(v.createdAt(), tradingDate, zone);
      if (createdLead < 0) continue;
      long cancelLead = cancelled ? leadOf(v.cancelledAt(), tradingDate, zone) : -1;
      for (int lead = 0; lead <= Math.min(createdLead, MAX_LEAD); lead++) {
        if (lead > cancelLead) book[lead] += v.partySize();
      }
    }
    return book;
  }

  private static long leadOf(java.time.Instant at, LocalDate tradingDate, ZoneId zone) {
    return ChronoUnit.DAYS.between(at.atZone(zone).toLocalDate(), tradingDate);
  }
}
