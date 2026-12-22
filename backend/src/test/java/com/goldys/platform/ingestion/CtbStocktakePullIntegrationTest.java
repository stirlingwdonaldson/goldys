package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.ingestion.port.SourceConnector;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.core.task.SyncTaskExecutor;
import org.springframework.core.task.TaskExecutor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

@SpringBootTest(
    properties = {
      "tanda.sync-enabled=false",
      "app.scheduling.ctb.enabled=true",
      "app.scheduling.ctb.cron=-",
      "app.scheduling.ctb.stocktakes-cron=-"
    })
@Import({PostgresContainerConfiguration.class, CtbStocktakePullIntegrationTest.Synchronous.class})
class CtbStocktakePullIntegrationTest {
  @TestConfiguration
  static class Synchronous {
    @Bean("applicationTaskExecutor")
    TaskExecutor executor() {
      return new SyncTaskExecutor();
    }
  }

  @Autowired CtbStocktakePull pull;
  @Autowired IngestionService ingestion;
  @Autowired IngestionRunService runs;
  @Autowired JdbcTemplate jdbc;

  @MockitoSpyBean(name = "ctbStocktakeConnector")
  @Qualifier("ctbStocktakeConnector")
  SourceConnector connector;

  private Instant before;

  @BeforeEach
  void start() {
    before = Instant.now();
  }

  @Test
  void recordsItsOwnRunAndAdmissionBesideTheFullPull() {
    doAnswer(call -> null).when(connector).fetch(any(), any());

    pull.pullStocktakes();

    assertThat(latestAdmission())
        .containsEntry("schedule", "CTB_STOCKTAKES")
        .containsEntry("decision", "ADMITTED")
        .containsEntry("trigger_kind", "CRON")
        .containsEntry("connector_name", "ctb-stocktakes")
        .containsEntry("status", "NO_NEW_DATA");
    assertThat(ingestion.isRunnable("CTB")).isTrue();
  }

  @Test
  void aSourceFailureIsRecordedOnTheRun() {
    doThrow(new ConnectorFetchException("CONNECTOR_AUTH_FAILED", "Sign-in rejected"))
        .when(connector)
        .fetch(any(), any());

    pull.pullStocktakes();

    assertThat(latestAdmission()).containsEntry("status", "FAILED");
  }

  @Test
  void staysOutOfTheWayOfARunningFullPull() {
    UUID full = runs.start("CTB", "ctb-revenue", null, Instant.now());
    try {
      pull.pullStocktakes();
      verify(connector, never()).fetch(any(), any());
    } finally {
      runs.complete(full, null, Instant.now());
    }
  }

  private Map<String, Object> latestAdmission() {
    return jdbc.queryForMap(
        """
        SELECT d.schedule,e.decision,e.trigger_kind,r.connector_name,r.status
        FROM scheduled_admission_event e JOIN ingestion_run r ON r.id=e.run_id
        JOIN scheduled_definition_observation d ON d.id=e.definition_id
        WHERE e.observed_at>=? ORDER BY e.observed_at DESC LIMIT 1
        """,
        java.sql.Timestamp.from(before));
  }
}
