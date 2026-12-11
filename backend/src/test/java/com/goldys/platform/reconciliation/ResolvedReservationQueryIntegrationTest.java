package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.semantic.CoversMetric;
import com.goldys.platform.semantic.Period;
import com.goldys.platform.semantic.ReservationSummary;
import com.goldys.platform.semantic.ServicePeriodCovers;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class ResolvedReservationQueryIntegrationTest {

  @Autowired JdbcTemplate jdbc;
  @Autowired ResolvedReservationDayRepository repository;
  @Autowired ResolvedReservationQuery query;

  @BeforeEach
  void clean() {
    jdbc.update("truncate table resolved_reservation_day");
    // Only this class's synthetic future runs; a FULL run would otherwise settle every test's days.
    jdbc.update(
        "delete from ingestion_run where source_system='OPENTABLE' and started_at > '2090-01-01'");
    captureRun("opentable-api", "SUCCESS", "2099-01-01T02:00:00Z", "FULL");
    captureRun("opentable-api", "SUCCESS", "2099-03-11T02:00:00Z");
  }

  private void captureRun(String connector, String status, String startedAt) {
    captureRun(connector, status, startedAt, null);
  }

  private void captureRun(String connector, String status, String startedAt, String watermark) {
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,"
            + "input_watermark) values(gen_random_uuid(),'OPENTABLE',?,?,?::timestamptz,?)",
        connector,
        status,
        startedAt,
        watermark);
  }

  @Test
  void daysNoCaptureRefetchedStayMissingUntilAFullSync() {
    LocalDate beforeLapse = LocalDate.of(2101, 3, 10);
    LocalDate inLapse = LocalDate.of(2101, 3, 20);
    LocalDate afterLapse = LocalDate.of(2101, 6, 1);
    captureRun("opentable-api", "SUCCESS", "2101-03-11T02:00:00Z");
    // 101 days later: the incremental window only reaches back to 16 April.
    captureRun("opentable-api", "SUCCESS", "2101-06-20T02:00:00Z");
    repository.save(day(beforeLapse, "DINNER", 5, 5, 12, 0, 0, 0));
    repository.save(day(inLapse, "DINNER", 6, 0, 0, 0, 0, 0));
    repository.save(day(afterLapse, "DINNER", 7, 7, 20, 0, 0, 0));

    assertThat(query.dailyCovers(beforeLapse, afterLapse))
        .extracting(CoversMetric::covers)
        .containsExactly(12L, null, 20L);
    assertThat(query.bookingToCoverConversion(beforeLapse, afterLapse)).isEmpty();
    assertThat(query.bookingToCoverConversion(afterLapse, afterLapse)).isPresent();

    captureRun("opentable-api", "SUCCESS", "2101-06-21T02:00:00Z", "FULL");
    assertThat(query.summary(inLapse).orElseThrow().covers()).isZero();
    assertThat(query.bookingToCoverConversion(beforeLapse, afterLapse)).isPresent();
  }

  @Test
  void aReservationsCsvUploadSettlesNothing() {
    LocalDate d = LocalDate.of(2103, 4, 1);
    captureRun("opentable-reservations", "SUCCESS", "2103-05-01T02:00:00Z");
    repository.save(day(d, "DINNER", 6, 0, 0, 0, 0, 0));

    assertThat(query.summary(d).orElseThrow().covers()).isNull();
  }

  @Test
  void outcomesAfterTheLastSuccessfulCaptureAreMissingNotZero() {
    LocalDate settled = LocalDate.of(2099, 3, 10);
    LocalDate captureDay = LocalDate.of(2099, 3, 11);
    LocalDate later = LocalDate.of(2099, 3, 12);
    captureRun("opentable-api", "NO_NEW_DATA", "2099-03-14T02:00:00Z");
    captureRun("opentable-reviews", "SUCCESS", "2099-03-14T02:00:00Z");
    repository.save(day(settled, "DINNER", 10, 9, 30, 1, 0, 2));
    repository.save(day(captureDay, "DINNER", 12, 0, 0, 0, 0, 0));
    repository.save(day(later, "DINNER", 8, 0, 0, 1, 0, 0));

    ReservationSummary open = query.summary(captureDay).orElseThrow();
    assertThat(open.bookings()).isEqualTo(12);
    assertThat(open.expectedBookings()).isEqualTo(12);
    assertThat(open.covers()).isNull();
    assertThat(open.attended()).isNull();
    assertThat(open.noShows()).isNull();
    assertThat(open.walkIns()).isNull();
    assertThat(open.bookingToCoverConversion()).isNull();
    assertThat(query.summary(settled).orElseThrow().covers()).isEqualTo(30L);
    assertThat(query.dailyCovers(settled, later))
        .containsExactly(
            new CoversMetric(settled, 30, "OPENTABLE", false),
            new CoversMetric(captureDay, null, "OPENTABLE", false),
            new CoversMetric(later, null, "OPENTABLE", false));
    assertThat(query.coversByServicePeriod(later, later))
        .containsExactly(new ServicePeriodCovers(later, "DINNER", null));
    assertThat(query.bookingToCoverConversion(settled, later)).isEmpty();
    assertThat(query.bookingToCoverConversion(settled, settled)).isPresent();
  }

  @Test
  void aManualCoversOverrideStillReportsOnAnUncapturedDay() {
    LocalDate later = LocalDate.of(2099, 3, 12);
    repository.save(
        new ResolvedReservationDay(
            later, "DINNER", 8, 0, 75, 1, 0, 0, 40, "override", "manual", false, Instant.EPOCH));

    ReservationSummary summary = query.summary(later).orElseThrow();
    assertThat(summary.covers()).isEqualTo(75L);
    assertThat(summary.attended()).isNull();
    assertThat(query.dailyCovers(later, later))
        .containsExactly(new CoversMetric(later, 75, "manual", false));
  }

  @Test
  void dailyCoversSumsAcrossServicePeriods() {
    LocalDate d = LocalDate.of(2026, 9, 20);
    repository.save(day(d, "LUNCH", 30, 28, 120, 1, 1, 3));
    repository.save(day(d, "DINNER", 50, 48, 190, 2, 0, 6));

    assertThat(query.dailyCovers(d, d))
        .containsExactly(new CoversMetric(d, 310, "OPENTABLE", false));
  }

  @Test
  void summaryComputesDerivedRatios() {
    LocalDate d = LocalDate.of(2026, 9, 20);
    repository.save(day(d, "LUNCH", 6, 4, 16, 1, 1, 0));
    repository.save(day(d, "DINNER", 4, 4, 16, 0, 0, 2));

    ReservationSummary summary = query.summary(d).orElseThrow();
    assertThat(summary.bookings()).isEqualTo(10);
    assertThat(summary.attended()).isEqualTo(8L);
    assertThat(summary.covers()).isEqualTo(32L);
    assertThat(summary.noShows()).isEqualTo(1L);
    assertThat(summary.avgPartySize()).isEqualByComparingTo(new BigDecimal("4.0000"));
    assertThat(summary.noShowRate()).isEqualByComparingTo(new BigDecimal("0.1429"));
    assertThat(summary.bookingToCoverConversion()).isEqualByComparingTo(new BigDecimal("0.8000"));
  }

  @Test
  void zeroDenominatorsYieldNullOrEmpty() {
    LocalDate d = LocalDate.of(2026, 9, 20);
    repository.save(day(d, "LUNCH", 0, 0, 0, 0, 0, 0));

    assertThat(query.noShowRate(d, d)).isEmpty();
    ReservationSummary summary = query.summary(d).orElseThrow();
    assertThat(summary.avgPartySize()).isNull();
    assertThat(summary.noShowRate()).isNull();
    assertThat(summary.bookingToCoverConversion()).isNull();
  }

  @Test
  void coversByServicePeriodReturnsOneRowPerPeriod() {
    LocalDate d = LocalDate.of(2026, 9, 20);
    repository.save(day(d, "LUNCH", 30, 28, 120, 1, 1, 3));
    repository.save(day(d, "DINNER", 50, 48, 190, 2, 0, 6));

    assertThat(query.coversByServicePeriod(d, d))
        .containsExactly(
            new ServicePeriodCovers(d, "LUNCH", 120), new ServicePeriodCovers(d, "DINNER", 190));
  }

  @Test
  void comparePeriodsComputesDelta() {
    repository.save(day(LocalDate.of(2026, 9, 13), "LUNCH", 10, 10, 100, 0, 0, 0));
    repository.save(day(LocalDate.of(2026, 9, 14), "LUNCH", 11, 10, 120, 0, 1, 0));

    var comparison =
        query.comparePeriods(
            new Period(LocalDate.of(2026, 9, 13), LocalDate.of(2026, 9, 13)),
            new Period(LocalDate.of(2026, 9, 14), LocalDate.of(2026, 9, 14)));

    assertThat(comparison.coversA()).isEqualTo(100);
    assertThat(comparison.coversB()).isEqualTo(120);
    assertThat(comparison.coversDeltaPercent()).isEqualByComparingTo(new BigDecimal("0.2000"));
  }

  private static ResolvedReservationDay day(
      LocalDate date,
      String period,
      long bookings,
      long attended,
      long covers,
      long cancelled,
      long noShows,
      long walkIns) {
    return new ResolvedReservationDay(
        date,
        period,
        bookings,
        attended,
        covers,
        cancelled,
        noShows,
        walkIns,
        0,
        "single",
        "OPENTABLE",
        false,
        Instant.EPOCH);
  }
}
