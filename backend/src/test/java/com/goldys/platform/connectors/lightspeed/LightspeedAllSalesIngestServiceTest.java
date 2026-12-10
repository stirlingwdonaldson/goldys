package com.goldys.platform.connectors.lightspeed;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.goldys.platform.canonical.CanonicalDailySalesIngest;
import com.goldys.platform.canonical.DailySalesInput;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;

class LightspeedAllSalesIngestServiceTest {

  private static final ObjectMapper MAPPER = new ObjectMapper();
  private static final java.util.UUID RAW = java.util.UUID.randomUUID();

  @Test
  void missingTaxPreservesGrossButCannotFabricateExclusiveRevenue() throws Exception {
    IngestionService ingestion = Mockito.mock(IngestionService.class);
    org.mockito.Mockito.when(
            ingestion.ingestDeliveryForProcessing(
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any()))
        .thenReturn(java.util.Optional.of(RAW));
    CanonicalDailySalesIngest canonical = Mockito.mock(CanonicalDailySalesIngest.class);
    var service =
        new LightspeedAllSalesIngestService(
            ingestion, canonical, new LightspeedAllSalesCsvParser());
    ObjectNode root = MAPPER.createObjectNode();
    root.putObject("attachment")
        .put(
            "data",
            "Sales Data Sale Closed Date,Sales Data Total Inc Tax,Sales Data Total Tax\n2026-09-20,110,\n");
    service.ingest(MAPPER.writeValueAsBytes(root));
    var input = ArgumentCaptor.forClass(DailySalesInput.class);
    verify(canonical).record(input.capture());
    assertThat(input.getValue().totalSales()).isEqualByComparingTo("110");
    assertThat(input.getValue().gstTotal()).isNull();
    assertThat(input.getValue().netTotal()).isNull();
  }

  @Test
  void malformedAttachmentRecordsAProcessingFailureAfterRawReceipt() {
    IngestionService ingestion = Mockito.mock(IngestionService.class);
    org.mockito.Mockito.when(
            ingestion.ingestDeliveryForProcessing(
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any()))
        .thenReturn(java.util.Optional.of(RAW));
    var service =
        new LightspeedAllSalesIngestService(
            ingestion,
            Mockito.mock(CanonicalDailySalesIngest.class),
            new LightspeedAllSalesCsvParser());
    org.assertj.core.api.Assertions.assertThatThrownBy(
            () -> service.ingest("broken".getBytes(StandardCharsets.UTF_8)))
        .isInstanceOf(com.goldys.platform.ingestion.port.ConnectorFetchException.class);
    verify(ingestion)
        .recordProcessingStage(
            org.mockito.ArgumentMatchers.eq(RAW),
            org.mockito.ArgumentMatchers.eq(
                com.goldys.platform.ingestion.IngestionStageKind.PARSED),
            org.mockito.ArgumentMatchers.eq(
                com.goldys.platform.ingestion.IngestionStageOutcome.FAILED),
            org.mockito.ArgumentMatchers.any());
  }

  @Test
  void persistsRawAndAggregatesPerSaleDate() throws Exception {
    IngestionService ingestion = Mockito.mock(IngestionService.class);
    org.mockito.Mockito.when(
            ingestion.ingestDeliveryForProcessing(
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any()))
        .thenReturn(java.util.Optional.of(RAW));
    CanonicalDailySalesIngest canonical = Mockito.mock(CanonicalDailySalesIngest.class);
    LightspeedAllSalesIngestService service =
        new LightspeedAllSalesIngestService(
            ingestion, canonical, new LightspeedAllSalesCsvParser());

    String csv =
        "Sales Data Sale Closed Date,Sales Data Total Inc Tax,Sales Data Total Tax\n"
            + "2026-09-20,64.00,5.26\n"
            + "2026-09-20,10.00,0.91\n"
            + "2026-09-21,23.50,2.14\n";
    ObjectNode root = MAPPER.createObjectNode();
    root.putObject("attachment").put("data", csv);
    byte[] body = MAPPER.writeValueAsBytes(root);

    service.ingest(body);

    verify(ingestion)
        .ingestDeliveryForProcessing(
            "LIGHTSPEED",
            "lightspeed-all-sales",
            FetchMethod.FILE_EXPORT,
            "application/json",
            body,
            StandardCharsets.UTF_8.name(),
            "lightspeed-all-sales");

    ArgumentCaptor<DailySalesInput> captor = ArgumentCaptor.forClass(DailySalesInput.class);
    Mockito.verify(canonical, Mockito.times(2)).record(captor.capture());
    var inputs = captor.getAllValues();

    DailySalesInput day20 =
        inputs.stream()
            .filter(i -> i.tradingDate().equals(LocalDate.parse("2026-09-20")))
            .findFirst()
            .orElseThrow();
    assertThat(day20.totalSales()).isEqualByComparingTo("74.00");
    assertThat(day20.gstTotal()).isEqualByComparingTo("6.17");
    assertThat(day20.netTotal()).isEqualByComparingTo("67.83");

    DailySalesInput day21 =
        inputs.stream()
            .filter(i -> i.tradingDate().equals(LocalDate.parse("2026-09-21")))
            .findFirst()
            .orElseThrow();
    assertThat(day21.totalSales()).isEqualByComparingTo("23.50");
    assertThat(day21.gstTotal()).isEqualByComparingTo("2.14");
  }
}
