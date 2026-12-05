package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import io.sentry.MonitorConfig;
import java.util.function.Consumer;
import org.junit.jupiter.api.Test;

class CtbScheduledPullTest {
  private static final String CRON = "0 0 4 * * *";
  private static final String ZONE = "Australia/Melbourne";

  @Test
  @SuppressWarnings("unchecked")
  void delegatesToRunConnectorForCtb() {
    IngestionService ingestion = mock(IngestionService.class);
    CtbScheduledPull pull = new CtbScheduledPull(ingestion, CRON, ZONE);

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
    CtbScheduledPull pull = new CtbScheduledPull(ingestion, CRON, ZONE);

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
    var pull = new CtbScheduledPull(mock(IngestionService.class), CRON, ZONE);
    var config =
        (MonitorConfig)
            org.springframework.test.util.ReflectionTestUtils.getField(pull, "monitorConfig");
    pull.pullCtb();
    assertThat(config.getMaxRuntime()).isEqualTo(30L);
    org.springframework.test.util.ReflectionTestUtils.setField(pull, "recipeRefreshEnabled", true);
    pull.pullCtb();
    assertThat(config.getMaxRuntime()).isEqualTo(120L);
  }
}
