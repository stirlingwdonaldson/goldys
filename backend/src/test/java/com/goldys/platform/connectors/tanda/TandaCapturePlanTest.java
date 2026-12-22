package com.goldys.platform.connectors.tanda;

import static org.assertj.core.api.Assertions.*;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class TandaCapturePlanTest {
  @Test
  void regularPlanRequestsNoStaffRecordsAndKeepsEndpointOrderAndFuturePadding() {
    var plan = TandaCapturePlan.regular(LocalDate.parse("2026-11-26"), 1);
    assertThat(plan.stream().map(TandaCapturePlan.Request::endpoint))
        .containsExactly(
            "locations",
            "departments",
            "schedules?from=2026-11-26&to=2026-12-02&show_costs=true&show_award_interpretation=true&include_names=true",
            "schedules?from=2026-12-03&to=2026-12-09&show_costs=true&show_award_interpretation=true&include_names=true",
            "schedules?from=2026-12-10&to=2026-12-10&show_costs=true&show_award_interpretation=true&include_names=true",
            "leave?from=2026-11-26&to=2026-12-10&include_inactive=true",
            timesheet(LocalDate.parse("2026-11-26")));
    assertThat(plan.getFirst().paged()).isFalse();
    assertThat(plan.subList(1, plan.size())).allMatch(TandaCapturePlan.Request::paged);
    assertThat(plan.stream().map(TandaCapturePlan.Request::dataset))
        .containsExactly(
            "locations",
            "departments",
            "schedules",
            "schedules",
            "schedules",
            "leave",
            "timesheets");
  }

  @ParameterizedTest
  @ValueSource(strings = {"2024-02-28", "2026-04-04", "2026-10-03", "2026-12-31"})
  void everySupportedRangeHasExactDailyCoverageAndBoundedDisjointScheduleWindows(String date) {
    LocalDate from = LocalDate.parse(date);
    for (int days = 1; days <= 366; days++) {
      LocalDate to = from.plusDays(days - 1L);
      var plan = TandaCapturePlan.historical(from, to);
      List<String> timesheets =
          plan.stream()
              .filter(r -> r.dataset().equals("timesheets"))
              .map(TandaCapturePlan.Request::endpoint)
              .toList();
      assertThat(timesheets)
          .containsExactlyElementsOf(
              from.datesUntil(to.plusDays(1)).map(TandaCapturePlanTest::timesheet).toList());
      var schedules = plan.stream().filter(r -> r.dataset().equals("schedules")).toList();
      assertThat(schedules).hasSize((days + 6) / 7);
      LocalDate next = from;
      for (var request : schedules) {
        String endpoint = request.endpoint();
        LocalDate start = LocalDate.parse(endpoint.substring(15, 25));
        LocalDate end = LocalDate.parse(endpoint.substring(29, 39));
        assertThat(start).isEqualTo(next);
        assertThat(ChronoUnit.DAYS.between(start, end)).isBetween(0L, 6L);
        assertThat(end).isBeforeOrEqualTo(to);
        next = end.plusDays(1);
      }
      assertThat(next).isEqualTo(to.plusDays(1));
      assertThat(plan)
          .contains(
              new TandaCapturePlan.Request(
                  "leave?from=" + from + "&to=" + to + "&include_inactive=true", "leave", true));
      assertThat(plan).hasSize(3 + days + (days + 6) / 7);
    }
  }

  @Test
  void invalidOrUnboundedScopesFailAndPlansAreImmutable() {
    LocalDate day = LocalDate.parse("2026-01-01");
    assertThatThrownBy(() -> TandaCapturePlan.historical(day, day.minusDays(1)))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> TandaCapturePlan.historical(day, day.plusDays(366)))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> TandaCapturePlan.historical(null, day))
        .isInstanceOf(NullPointerException.class);
    assertThatThrownBy(() -> TandaCapturePlan.historical(day, null))
        .isInstanceOf(NullPointerException.class);
    for (int invalid : new int[] {0, -1, 367})
      assertThatThrownBy(() -> TandaCapturePlan.regular(day, invalid))
          .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> TandaCapturePlan.historical(day, day).clear())
        .isInstanceOf(UnsupportedOperationException.class);
  }

  private static String timesheet(LocalDate day) {
    return "timesheets/on/"
        + day
        + "?show_costs=true&include_oncosts=true&show_award_interpretation=true&show_variance=true&skip_status_update=true&include_names=true";
  }

  @org.junit.jupiter.api.Test
  void aggregateCaptureBudgetHoldsBeforeAccumulatingLargeDecodedPages() {
    org.assertj.core.api.Assertions.assertThatCode(
            () ->
                TandaPublicationService.requireBudget(
                    TandaPublicationService.MAX_CAPTURE_BYTES,
                    TandaPublicationService.MAX_CAPTURE_ROWS))
        .doesNotThrowAnyException();
    org.assertj.core.api.Assertions.assertThatThrownBy(
            () ->
                TandaPublicationService.requireBudget(
                    TandaPublicationService.MAX_CAPTURE_BYTES + 1, 0))
        .hasMessageContaining("aggregate");
    org.assertj.core.api.Assertions.assertThatThrownBy(
            () ->
                TandaPublicationService.requireBudget(
                    0, TandaPublicationService.MAX_CAPTURE_ROWS + 1))
        .hasMessageContaining("aggregate");
  }
}
