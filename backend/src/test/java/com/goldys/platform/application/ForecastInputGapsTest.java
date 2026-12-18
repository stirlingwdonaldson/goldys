package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.forecasting.ForecastInputSnapshot;
import com.goldys.platform.semantic.catalog.Calendar;
import com.goldys.platform.semantic.catalog.MetricCoverage;
import com.goldys.platform.semantic.catalog.MetricId;
import com.goldys.platform.semantic.catalog.MetricProvenance;
import com.goldys.platform.semantic.catalog.TimeGrain;
import com.goldys.platform.semantic.catalog.TimeRange;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ForecastInputGapsTest {
  private static final LocalDate FROM = LocalDate.of(2025, 12, 18);
  private static final LocalDate TO = LocalDate.of(2026, 12, 17);

  @Test
  void summarisesGapsInPlainWordsAndDropsPerDaySourceNotices() {
    List<LocalDate> netGaps =
        List.of(
            LocalDate.of(2025, 12, 25),
            LocalDate.of(2026, 1, 27),
            LocalDate.of(2026, 6, 15),
            LocalDate.of(2026, 6, 16),
            LocalDate.of(2026, 6, 17));
    List<LocalDate> bookingGaps =
        List.of(LocalDate.of(2025, 12, 25), LocalDate.of(2026, 1, 27), LocalDate.of(2026, 6, 17));
    ForecastInputSnapshot snapshot =
        new ForecastInputSnapshot(
            null,
            Map.of(
                "sales.net", provenance(MetricId.SALES_NET, FROM, netGaps),
                "sales.food",
                    provenance(
                        MetricId.SALES_FOOD,
                        LocalDate.of(2026, 7, 8),
                        List.of(LocalDate.of(2025, 12, 20), LocalDate.of(2026, 8, 1))),
                "reservations.bookings",
                    provenance(MetricId.RESERVATIONS_BOOKINGS, FROM, bookingGaps),
                "reservations.booked_covers",
                    provenance(MetricId.RESERVATIONS_BOOKED_COVERS, FROM, bookingGaps)),
            List.of(
                "sales.net: 2026-04-10: sources differ beyond the agreed tolerance; retained"
                    + " LIGHTSPEED_PAYMENTS amounts, flagged for review.",
                "sales.net: Excludes evidenced GST.",
                "No booking pickup history; the model estimates late bookings on its own",
                "Forecast uses an immutable input snapshot; incomplete inputs remain gaps, not zero"),
            Instant.EPOCH);

    assertThat(ForecastInputGaps.of(snapshot))
        .containsExactly(
            "Net sales: 5 days missing (25 Dec 2025, 27 Jan 2026, 15–17 Jun 2026)",
            "Food sales: 1 day missing (1 Aug 2026)",
            "Bookings and booked covers: 3 days missing (25 Dec 2025, 27 Jan 2026, 17 Jun 2026)",
            "No booking pickup history; the model estimates late bookings on its own",
            "Missing days are left out of the forecast, not counted as zero.");
  }

  @Test
  void longGapListsAreShortened() {
    List<LocalDate> days =
        List.of(1, 3, 5, 7, 9, 11, 13, 15).stream().map(d -> LocalDate.of(2026, 3, d)).toList();
    assertThat(ForecastInputGaps.ranges(days))
        .isEqualTo(
            "1 Mar 2026, 3 Mar 2026, 5 Mar 2026, 7 Mar 2026, 9 Mar 2026, 11 Mar 2026 and 2 more");
  }

  private static MetricProvenance provenance(
      MetricId id, LocalDate firstObserved, List<LocalDate> missing) {
    List<LocalDate> observed =
        firstObserved.datesUntil(TO.plusDays(1)).filter(d -> !missing.contains(d)).toList();
    return new MetricProvenance(
            id,
            "1",
            new TimeRange(FROM, TO, Calendar.CALENDAR),
            TimeGrain.DAY,
            "sales",
            null,
            missing,
            "1",
            null)
        .withCoverage(new MetricCoverage(FROM, TO, observed, List.of(), missing));
  }
}
