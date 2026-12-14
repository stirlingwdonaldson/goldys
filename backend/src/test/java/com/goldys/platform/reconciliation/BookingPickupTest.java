package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.canonical.ReservationView;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.Test;

class BookingPickupTest {
  private static final ZoneId MELBOURNE = ZoneId.of("Australia/Melbourne");
  private static final LocalDate SAT = LocalDate.of(2026, 9, 19);
  private static final Instant SERVICE = Instant.parse("2026-09-19T08:00:00Z");

  @Test
  void replaysCreationAndCancellationByVenueDay() {
    long[] book =
        BookingPickup.asOfBooks(
            SAT,
            List.of(
                view(4, "BOOKED", "2026-09-09T01:00:00Z", null),
                view(2, "SEATED", "2026-09-17T13:30:00Z", null),
                view(6, "CANCELLED", "2026-09-14T01:00:00Z", "2026-09-18T01:00:00Z"),
                view(3, "COMPLETED", "2026-09-19T02:00:00Z", null),
                view(8, "WALK_IN", "2026-09-19T08:00:00Z", null),
                view(5, "BOOKED", null, null),
                view(7, "CANCELLED", "2026-09-10T01:00:00Z", null)),
            MELBOURNE);

    assertThat(book[0]).isEqualTo(4 + 2 + 3);
    assertThat(book[1]).isEqualTo(4 + 2);
    assertThat(book[2]).isEqualTo(4 + 2 + 6);
    assertThat(book[5]).isEqualTo(4 + 6);
    assertThat(book[6]).isEqualTo(4);
    assertThat(book[10]).isEqualTo(4);
    assertThat(book[11]).isZero();
    assertThat(book).hasSize(BookingPickup.MAX_LEAD + 1);
  }

  @Test
  void bookingsMadeBeyondTheHorizonCountAtEveryLead() {
    long[] book =
        BookingPickup.asOfBooks(
            SAT, List.of(view(10, "BOOKED", "2026-05-01T01:00:00Z", null)), MELBOURNE);
    assertThat(book[BookingPickup.MAX_LEAD]).isEqualTo(10);
    assertThat(book[0]).isEqualTo(10);
  }

  private static ReservationView view(int party, String status, String created, String cancelled) {
    return new ReservationView(
        SAT,
        "OPENTABLE",
        SERVICE,
        party,
        status,
        created == null ? null : Instant.parse(created),
        cancelled == null ? null : Instant.parse(cancelled));
  }
}
