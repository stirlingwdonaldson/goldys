package com.goldys.platform.connectors.lightspeed;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.IngestionStageKind;
import com.goldys.platform.ingestion.IngestionStageOutcome;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class LightspeedProductIngestServiceTest {
  @Mock IngestionService ingestion;

  @ParameterizedTest
  @ValueSource(
      strings = {
        "not-json",
        "",
        "{\"attachment\":{\"data\":\"\"}}",
        "{\"date\":\"2026-10-04\",\"from\":\"2026-10-04\",\"to\":\"2026-10-04\",\"site\":\"claimed\",\"attachment\":{\"data\":\"csv\"}}"
      })
  void retainsRawBeforeRecordingFailedParseAndNeverClaimsCanonicalPublication(String input) {
    byte[] bytes = input.getBytes(StandardCharsets.UTF_8);
    UUID raw = UUID.randomUUID();
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(raw));
    assertThatThrownBy(() -> new LightspeedProductIngestService(ingestion).ingest(bytes))
        .isInstanceOf(ConnectorFetchException.class)
        .hasFieldOrPropertyWithValue("failureType", "UNVERIFIED_PRODUCT_REPORT_SCOPE");
    var order = inOrder(ingestion);
    order
        .verify(ingestion)
        .ingestDeliveryForProcessing(
            "LIGHTSPEED",
            "lightspeed-products",
            FetchMethod.FILE_EXPORT,
            "application/json",
            bytes,
            "UTF-8",
            "lightspeed-products");
    order
        .verify(ingestion)
        .recordProcessingStage(
            eq(raw),
            eq(IngestionStageKind.PARSED),
            eq(IngestionStageOutcome.FAILED),
            any(ConnectorFetchException.class));
    verifyNoMoreInteractions(ingestion);
  }

  @Test
  void rawPersistenceFailureCannotProduceFalseProcessingEvidence() {
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenThrow(new IllegalStateException("Raw store unavailable"));
    assertThatThrownBy(() -> new LightspeedProductIngestService(ingestion).ingest(new byte[] {1}))
        .hasMessage("Raw store unavailable");
    verify(ingestion, never()).recordProcessingStage(any(), any(), any(), any());
  }
}
