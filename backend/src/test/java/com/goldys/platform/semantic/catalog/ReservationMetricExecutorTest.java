package com.goldys.platform.semantic.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.goldys.platform.semantic.MissingDataStatus;
import com.goldys.platform.semantic.ReservationMetricsQuery;
import com.goldys.platform.semantic.ReservationSummary;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class ReservationMetricExecutorTest {

  private static final LocalDate SEP_13 = LocalDate.of(2026, 9, 13);

  @Test
  void sumsCoversPerDay() {
    ReservationMetricsQuery q = mock(ReservationMetricsQuery.class);
    when(q.dailySummaries(SEP_13, SEP_13))
        .thenReturn(
            List.of(new ReservationSummary(SEP_13, 10, 8, 120, 1, 2, 3, 0, null, null, null)));

    ReservationMetricExecutor executor = new ReservationMetricExecutor(q, new MetricCatalog());
    MetricResult result =
        executor.evaluate(
            new MetricQuery(
                MetricId.RESERVATIONS_COVERS,
                new TimeRange(SEP_13, SEP_13, Calendar.CALENDAR),
                TimeGrain.DAY,
                Set.of(),
                null));

    assertThat(((TimeSeriesResult) result).series().get(0).points().get(0).value())
        .isEqualByComparingTo(new BigDecimal("120"));
  }

  @Test
  void uncapturedOutcomesAreMissingWhileBookingsStayReported() {
    ReservationMetricsQuery q = mock(ReservationMetricsQuery.class);
    when(q.dailySummaries(SEP_13, SEP_13))
        .thenReturn(
            List.of(
                new ReservationSummary(SEP_13, 10, 0, 0, 1, 0, 0, 40, null, null, null)
                    .withOutcomesMissing()));
    ReservationMetricExecutor executor = new ReservationMetricExecutor(q, new MetricCatalog());

    for (MetricId missing :
        List.of(
            MetricId.RESERVATIONS_COVERS,
            MetricId.RESERVATIONS_ATTENDED,
            MetricId.RESERVATIONS_NO_SHOWS)) {
      var point = firstPoint(executor, missing);
      assertThat(point.value()).as(missing.value()).isNull();
      assertThat(point.status()).isEqualTo(MissingDataStatus.NOT_RECEIVED);
    }
    assertThat(firstPoint(executor, MetricId.RESERVATIONS_BOOKINGS).value())
        .isEqualByComparingTo("10");
    assertThat(firstPoint(executor, MetricId.RESERVATIONS_EXPECTED_BOOKINGS).value())
        .isEqualByComparingTo("9");
    assertThat(firstPoint(executor, MetricId.RESERVATIONS_BOOKED_COVERS).value())
        .isEqualByComparingTo("40");
  }

  private static MetricPoint firstPoint(ReservationMetricExecutor executor, MetricId metric) {
    TimeSeriesResult result =
        (TimeSeriesResult)
            executor.evaluate(
                new MetricQuery(
                    metric,
                    new TimeRange(SEP_13, SEP_13, Calendar.CALENDAR),
                    TimeGrain.DAY,
                    Set.of(),
                    null));
    return result.series().get(0).points().get(0);
  }

  @Test
  void picksTheFieldForEachMetricAndFlagsMissingDays() {
    ReservationMetricsQuery q = mock(ReservationMetricsQuery.class);
    LocalDate sep14 = SEP_13.plusDays(1);
    when(q.dailySummaries(SEP_13, sep14))
        .thenReturn(
            List.of(new ReservationSummary(SEP_13, 10, 8, 120, 1, 2, 3, 0, null, null, null)));

    ReservationMetricExecutor executor = new ReservationMetricExecutor(q, new MetricCatalog());
    MetricResult result =
        executor.evaluate(
            new MetricQuery(
                MetricId.RESERVATIONS_NO_SHOWS,
                new TimeRange(SEP_13, sep14, Calendar.CALENDAR),
                TimeGrain.DAY,
                Set.of(),
                null));

    TimeSeriesResult ts = (TimeSeriesResult) result;
    assertThat(ts.series().get(0).points().get(0).value()).isEqualByComparingTo("2");
    assertThat(ts.series().get(0).points().get(1).value()).isNull();
    assertThat(ts.series().get(0).points().get(1).status())
        .isEqualTo(MissingDataStatus.NOT_RECEIVED);
    assertThat(ts.notices())
        .anySatisfy(
            note ->
                assertThat(note)
                    .contains(
                        "Incomplete subtotal",
                        "0 unresolved day(s)",
                        "1 day(s) without a resolved record"));
  }

  @Test
  void bookedCoversReturnsDailySeries() {
    ReservationMetricsQuery q = mock(ReservationMetricsQuery.class);
    LocalDate sep14 = SEP_13.plusDays(1);
    when(q.dailySummaries(SEP_13, sep14))
        .thenReturn(
            List.of(
                new ReservationSummary(SEP_13, 10, 8, 120, 1, 2, 3, 50, null, null, null),
                new ReservationSummary(sep14, 12, 9, 130, 0, 1, 4, 55, null, null, null)));

    ReservationMetricExecutor executor = new ReservationMetricExecutor(q, new MetricCatalog());
    MetricResult result =
        executor.evaluate(
            new MetricQuery(
                MetricId.RESERVATIONS_BOOKED_COVERS,
                new TimeRange(SEP_13, sep14, Calendar.CALENDAR),
                TimeGrain.DAY,
                Set.of(),
                null));

    TimeSeriesResult ts = (TimeSeriesResult) result;
    assertThat(ts.series()).hasSize(1);
    assertThat(ts.series().get(0).points().get(0).value()).isEqualByComparingTo("50");
    assertThat(ts.series().get(0).points().get(1).value()).isEqualByComparingTo("55");
  }
}
