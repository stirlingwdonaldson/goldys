package com.goldys.platform.forecasting;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ForecastScheduleTest {
  private static final Instant SEVEN_AM = Instant.parse("2026-12-23T20:00:00Z");
  private static final LocalDate YESTERDAY = LocalDate.of(2026, 12, 23);

  private final ForecastService forecasts = mock(ForecastService.class);
  private final ForecastRunRepository runs = mock(ForecastRunRepository.class);
  private final ForecastSchedule schedule =
      new ForecastSchedule(
          forecasts, runs, Clock.fixed(SEVEN_AM, ZoneId.of("Australia/Melbourne")));

  @BeforeEach
  void newRun() {
    when(forecasts.submit(any(), any(), any(), anyInt(), any()))
        .thenAnswer(
            call ->
                ForecastRun.create(
                    call.getArgument(0),
                    call.getArgument(1),
                    call.getArgument(2),
                    YESTERDAY,
                    call.getArgument(3),
                    call.getArgument(4),
                    SEVEN_AM));
  }

  @Test
  void startsOneRunFromYesterdaysSales() {
    schedule.refresh();

    verify(forecasts)
        .submit("sales.net", List.of(), YESTERDAY.minusDays(365), 90, "daily schedule");
  }

  @Test
  void leavesACurrentRunAlone() {
    existing(new BigDecimal("21960"));

    schedule.refresh();

    verify(forecasts, never()).submit(any(), any(), any(), anyInt(), any());
  }

  @Test
  void runsAgainWhenTheEarlierRunMissedYesterdaysSales() {
    existing(null);

    schedule.refresh();

    verify(forecasts).submit(eq("sales.net"), any(), any(), anyInt(), any());
  }

  @Test
  void aFailedStartDoesNotEscape() {
    doThrow(new IllegalArgumentException("insufficient history"))
        .when(forecasts)
        .submit(any(), any(), any(), anyInt(), any());

    assertThatCode(schedule::refresh).doesNotThrowAnyException();
  }

  private void existing(BigDecimal yesterdaysNet) {
    ForecastRun run =
        ForecastRun.create(
            "sales.net", List.of(), YESTERDAY.minusDays(1), YESTERDAY, 90, "o", SEVEN_AM);
    run.captureInput(
        new ForecastInputSnapshot(
            new ForecastModelRequest(
                List.of(YESTERDAY.minusDays(1), YESTERDAY),
                Arrays.asList(BigDecimal.ONE, yesterdaysNet),
                null,
                null,
                null,
                90,
                List.of("0.5"),
                null,
                null),
            Map.of(),
            List.of(),
            SEVEN_AM));
    when(runs.findByTargetMetricAndHistoryToAndStatusIn(eq("sales.net"), eq(YESTERDAY), any()))
        .thenReturn(List.of(run));
  }
}
