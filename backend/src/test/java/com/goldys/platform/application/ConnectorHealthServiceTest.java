package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.semantic.ConnectorHealth;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class ConnectorHealthServiceTest {

  @Test
  void mapsLatestRunsToHealth() {
    IngestionService ingestion = mock(IngestionService.class);
    when(ingestion.latestConnectorHealth())
        .thenReturn(
            List.of(
                new ConnectorHealth(
                    "OPENTABLE",
                    "opentable-csv-drop",
                    Instant.parse("2026-10-06T10:00:00Z"),
                    "SUCCESS")));
    ConnectorHealthService service = new ConnectorHealthService(ingestion);

    var health = service.health();

    assertThat(health).hasSize(1);
    assertThat(health.get(0).source()).isEqualTo("OPENTABLE");
    assertThat(health.get(0).connector()).isEqualTo("opentable-csv-drop");
    assertThat(health.get(0).status()).isEqualTo("SUCCESS");
    assertThat(health.get(0).lastRunAt()).isEqualTo(Instant.parse("2026-10-06T10:00:00Z"));
    verify(ingestion, never()).connectorHealthRuns();
  }
}
