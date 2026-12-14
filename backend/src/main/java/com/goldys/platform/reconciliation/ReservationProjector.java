package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.CanonicalReservationQuery;
import com.goldys.platform.canonical.ReservationView;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReservationProjector {
  private static final Clock CLOCK = Clock.systemUTC();

  private final ProjectionWriteLock writeLock;
  private final CanonicalReservationQuery reservations;
  private final ReservationOverrideRepository overrides;
  private final ResolvedReservationDayRepository resolved;
  private final ResolvedReservationPickupStore pickup;
  private final ZoneId zone;
  private final LocalTime lunchCutoff;

  public ReservationProjector(
      CanonicalReservationQuery reservations,
      ReservationOverrideRepository overrides,
      ResolvedReservationDayRepository resolved,
      ResolvedReservationPickupStore pickup,
      @Value("${opentable.timezone:Australia/Melbourne}") String zone,
      @Value("${reservations.service-period.lunch-cutoff:15:00}") String lunchCutoff,
      ProjectionWriteLock writeLock) {
    this.reservations = reservations;
    this.overrides = overrides;
    this.resolved = resolved;
    this.pickup = pickup;
    this.writeLock = writeLock;
    this.zone = ZoneId.of(zone);
    this.lunchCutoff = LocalTime.parse(lunchCutoff);
  }

  @Transactional
  public void recomputeAll() {
    writeLock.acquire(DatedProjectionQueue.Kind.RESERVATIONS);
    resolved.deleteAllInBatch();
    pickup.deleteAll();
    Set<LocalDate> dates = new LinkedHashSet<>();
    for (ReservationView v : reservations.currentReservations()) {
      dates.add(v.tradingDate());
    }
    project(dates);
  }

  @Transactional
  public void recompute(LocalDate... dates) {
    writeLock.acquire(DatedProjectionQueue.Kind.RESERVATIONS);
    project(Set.of(dates));
  }

  private void project(Set<LocalDate> dates) {
    if (dates.isEmpty()) {
      return;
    }
    resolved.deleteByTradingDateIn(dates);
    pickup.deleteDates(dates);

    Map<Key, Mutable> buckets = new HashMap<>();
    Map<LocalDate, List<ReservationView>> byDate = new HashMap<>();
    for (ReservationView v : reservations.currentReservationsForDates(dates)) {
      byDate.computeIfAbsent(v.tradingDate(), d -> new ArrayList<>()).add(v);
      Key key =
          new Key(v.tradingDate(), ServicePeriod.classify(v.reservationAt(), zone, lunchCutoff));
      buckets.computeIfAbsent(key, k -> new Mutable()).add(v);
    }

    Map<Key, Long> overrideByKey = new HashMap<>();
    for (ReservationOverride o : overrides.findAllCurrent()) {
      if (o.overriddenCovers() != null) {
        overrideByKey.put(new Key(o.tradingDate(), o.servicePeriod()), o.overriddenCovers());
      }
    }

    Instant now = CLOCK.instant();
    List<ResolvedReservationDay> rows = new ArrayList<>();
    for (Map.Entry<Key, Mutable> e : buckets.entrySet()) {
      Key key = e.getKey();
      Mutable m = e.getValue();
      Long overridden = overrideByKey.get(key);
      if (overridden != null) {
        rows.add(
            new ResolvedReservationDay(
                key.date(),
                key.period(),
                m.bookings,
                m.attended,
                overridden,
                m.cancelled,
                m.noShows,
                m.walkIns,
                m.bookedCovers,
                "override",
                "manual",
                false,
                now));
      } else {
        rows.add(
            new ResolvedReservationDay(
                key.date(),
                key.period(),
                m.bookings,
                m.attended,
                m.covers,
                m.cancelled,
                m.noShows,
                m.walkIns,
                m.bookedCovers,
                "single",
                "OPENTABLE",
                false,
                now));
      }
    }
    resolved.saveAll(rows);

    Map<LocalDate, long[]> books = new HashMap<>();
    byDate.forEach((date, views) -> books.put(date, BookingPickup.asOfBooks(date, views, zone)));
    pickup.insert(books);
  }

  private record Key(LocalDate date, String period) {}

  private static final class Mutable {
    long bookings;
    long attended;
    long covers;
    long cancelled;
    long noShows;
    long walkIns;
    long bookedCovers;

    void add(ReservationView v) {
      bookings++;
      if (!v.status().equals("CANCELLED") && !v.status().equals("WALK_IN")) {
        bookedCovers += v.partySize();
      }
      switch (v.status()) {
        case "SEATED", "COMPLETED" -> {
          attended++;
          covers += v.partySize();
        }
        case "WALK_IN" -> {
          attended++;
          covers += v.partySize();
          walkIns++;
        }
        case "CANCELLED" -> cancelled++;
        case "NO_SHOW" -> noShows++;
        default -> {}
      }
    }
  }
}
