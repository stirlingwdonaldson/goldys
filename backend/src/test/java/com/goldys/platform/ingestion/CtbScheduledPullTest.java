package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import io.sentry.MonitorConfig;
import java.time.Duration;
import java.time.Instant;
import java.util.function.Consumer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.TaskScheduler;

class CtbScheduledPullTest {
  private static final String CRON = "0 0 4 * * *";
  private static final String ZONE = "Australia/Melbourne";

  @Test
  @SuppressWarnings("unchecked")
  void delegatesToRunConnectorForCtb() {
    IngestionService ingestion = mock(IngestionService.class);
    CtbScheduledPull pull = pull(ingestion, mock(JdbcTemplate.class), mock(TaskScheduler.class));

    pull.pullCtb();

    verify(ingestion)
        .runScheduledConnector(
            eq("CTB"),
            eq(ScheduledAdmissionAccounting.Schedule.CTB_PULL),
            eq(ScheduledAdmissionAccounting.Trigger.CRON),
            any(Consumer.class));
  }

  @Test
  @SuppressWarnings("unchecked")
  void swallowsAnUnexpectedSchedulingError() {
    IngestionService ingestion = mock(IngestionService.class);
    doThrow(new IllegalStateException("boom"))
        .when(ingestion)
        .runScheduledConnector(
            eq("CTB"),
            eq(ScheduledAdmissionAccounting.Schedule.CTB_PULL),
            eq(ScheduledAdmissionAccounting.Trigger.CRON),
            any(Consumer.class));
    CtbScheduledPull pull = pull(ingestion, mock(JdbcTemplate.class), mock(TaskScheduler.class));

    pull.pullCtb();
  }

  @Test
  void onlyFailedAndPartialRunsFailTheMonitor() {
    assertThat(CtbScheduledPull.isFailure(IngestionStatus.FAILED)).isTrue();
    assertThat(CtbScheduledPull.isFailure(IngestionStatus.PARTIAL)).isTrue();
    assertThat(CtbScheduledPull.isFailure(IngestionStatus.SUCCESS)).isFalse();
    assertThat(CtbScheduledPull.isFailure(IngestionStatus.NO_NEW_DATA)).isFalse();
    assertThat(CtbScheduledPull.isFailure(null)).isFalse();
  }

  @Test
  void convertsSpringCronToSentryCrontabInVenueTime() {
    MonitorConfig config = CtbScheduledPull.monitorConfig(CRON, ZONE);

    assertThat(config.getSchedule().getValue()).isEqualTo("0 4 * * *");
    assertThat(config.getTimezone()).isEqualTo("Australia/Melbourne");
  }

  @Test
  void completeRecipeRefreshHasEnoughMonitorRuntimeWithoutChangingTheDefault() {
    var pull =
        pull(mock(IngestionService.class), mock(JdbcTemplate.class), mock(TaskScheduler.class));
    var config =
        (MonitorConfig)
            org.springframework.test.util.ReflectionTestUtils.getField(pull, "monitorConfig");
    pull.pullCtb();
    assertThat(config.getMaxRuntime()).isEqualTo(30L);
    org.springframework.test.util.ReflectionTestUtils.setField(pull, "recipeRefreshEnabled", true);
    pull.pullCtb();
    assertThat(config.getMaxRuntime()).isEqualTo(120L);
  }

  @Test
  @SuppressWarnings("unchecked")
  void zeroEvidenceTransportFailureRetriesOnceTwentyMinutesLater() {
    IngestionService ingestion = mock(IngestionService.class);
    JdbcTemplate jdbc = mock(JdbcTemplate.class);
    TaskScheduler scheduler = mock(TaskScheduler.class);
    when(jdbc.queryForObject(CtbScheduledPull.ZERO_EVIDENCE_TRANSPORT_FAILURE, Boolean.class))
        .thenReturn(true);
    completeWith(ingestion, IngestionStatus.FAILED);
    var pull = pull(ingestion, jdbc, scheduler);
    Instant before = Instant.now();

    pull.pullCtb();
    pull.pullCtb();

    var task = ArgumentCaptor.forClass(Runnable.class);
    var at = ArgumentCaptor.forClass(Instant.class);
    verify(scheduler, times(1)).schedule(task.capture(), at.capture());
    assertThat(at.getValue()).isBetween(before.plusSeconds(1199), Instant.now().plusSeconds(1200));
    task.getValue().run();
    verify(ingestion)
        .runScheduledConnector(
            eq("CTB"),
            eq(ScheduledAdmissionAccounting.Schedule.CTB_PULL),
            eq(ScheduledAdmissionAccounting.Trigger.RETRY),
            any(Consumer.class));
    verify(scheduler, times(1)).schedule(any(Runnable.class), any(Instant.class));
  }

  @ParameterizedTest
  @CsvSource({"FAILED,false", "PARTIAL,true", "SUCCESS,true"})
  void onlyZeroEvidenceTransportFailuresRetry(IngestionStatus status, boolean eligible) {
    IngestionService ingestion = mock(IngestionService.class);
    JdbcTemplate jdbc = mock(JdbcTemplate.class);
    TaskScheduler scheduler = mock(TaskScheduler.class);
    when(jdbc.queryForObject(CtbScheduledPull.ZERO_EVIDENCE_TRANSPORT_FAILURE, Boolean.class))
        .thenReturn(eligible);
    completeWith(ingestion, status);

    pull(ingestion, jdbc, scheduler).pullCtb();

    verify(scheduler, never()).schedule(any(Runnable.class), any(Instant.class));
  }

  @Test
  @SuppressWarnings("unchecked")
  void overlappingRunDoesNotRetry() {
    IngestionService ingestion = mock(IngestionService.class);
    JdbcTemplate jdbc = mock(JdbcTemplate.class);
    TaskScheduler scheduler = mock(TaskScheduler.class);
    completeWith(ingestion, null);

    pull(ingestion, jdbc, scheduler).pullCtb();

    verify(scheduler, never()).schedule(any(Runnable.class), any(Instant.class));
  }

  @SuppressWarnings("unchecked")
  private static void completeWith(IngestionService ingestion, IngestionStatus status) {
    doAnswer(
            call -> {
              ((Consumer<IngestionStatus>) call.getArgument(3)).accept(status);
              return null;
            })
        .when(ingestion)
        .runScheduledConnector(any(), any(), any(), any(Consumer.class));
  }

  private static CtbScheduledPull pull(
      IngestionService ingestion, JdbcTemplate jdbc, TaskScheduler scheduler) {
    return new CtbScheduledPull(ingestion, scheduler, jdbc, CRON, ZONE, Duration.ofMinutes(20));
  }
}
