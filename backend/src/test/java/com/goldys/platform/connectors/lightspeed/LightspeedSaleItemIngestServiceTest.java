package com.goldys.platform.connectors.lightspeed;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.goldys.platform.canonical.CanonicalSaleItemIngest;
import com.goldys.platform.canonical.SaleItemInput;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.IngestionStageKind;
import com.goldys.platform.ingestion.IngestionStageOutcome;
import com.goldys.platform.ingestion.RawLedgerQuery;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class LightspeedSaleItemIngestServiceTest {

  @Mock IngestionService ingestion;
  @Mock CanonicalSaleItemIngest canonical;
  @Mock LightspeedSaleItemCsvParser parser;

  private LightspeedSaleItemIngestService service() {
    return new LightspeedSaleItemIngestService(ingestion, canonical, parser);
  }

  private static byte[] body() {
    return "{\"attachment\":{\"data\":\"csv\"}}".getBytes(StandardCharsets.UTF_8);
  }

  private static LightspeedSaleItem item() {
    return item("SP-100 0919000001", "Example Staff");
  }

  private static LightspeedSaleItem item(String saleNumber, String staffName) {
    return new LightspeedSaleItem(
        "LI-1",
        LocalDate.parse("2026-09-19"),
        saleNumber,
        "Burger",
        "P-100",
        "SKU100",
        "Food",
        BigDecimal.ONE,
        new BigDecimal("22.00"),
        new BigDecimal("22.00"),
        new BigDecimal("2.00"),
        new BigDecimal("5.00"),
        "Dine in",
        "Sale",
        staffName,
        "Goldy's Main Bar",
        "12",
        null);
  }

  @Test
  void uniqueButMultipliedSaleNumberReportIsHeldAfterRawPersistence() throws Exception {
    var raw = UUID.randomUUID();
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(raw));
    var realParser = new LightspeedSaleItemCsvParser();
    byte[] csv =
        java.nio.file.Files.readAllBytes(
            java.nio.file.Path.of(
                "src/test/resources/fixtures/lightspeed/sale-items-unsafe-sale-number.csv"));
    assertThatThrownBy(
            () ->
                new LightspeedSaleItemIngestService(ingestion, canonical, realParser)
                    .ingest(
                        new com.fasterxml.jackson.databind.ObjectMapper()
                            .writeValueAsBytes(
                                java.util.Map.of(
                                    "attachment",
                                    java.util.Map.of(
                                        "data", new String(csv, StandardCharsets.UTF_8))))))
        .hasFieldOrPropertyWithValue("failureType", "UNSAFE_REPORT_GRAIN");
    verify(ingestion)
        .recordProcessingStage(
            org.mockito.ArgumentMatchers.eq(raw),
            org.mockito.ArgumentMatchers.eq(IngestionStageKind.PARSED),
            org.mockito.ArgumentMatchers.eq(IngestionStageOutcome.FAILED),
            org.mockito.ArgumentMatchers.any());
    verify(canonical, never()).record(any());
    assertThatThrownBy(
            () ->
                new LightspeedSaleItemIngestService(ingestion, canonical, realParser)
                    .preview(
                        new RawLedgerQuery.RawPayload(
                            raw,
                            new com.fasterxml.jackson.databind.ObjectMapper()
                                .writeValueAsBytes(
                                    java.util.Map.of(
                                        "attachment",
                                        java.util.Map.of(
                                            "data", new String(csv, StandardCharsets.UTF_8)))))))
        .hasFieldOrPropertyWithValue("failureType", "UNSAFE_REPORT_GRAIN");
  }

  @Test
  void verifiedAdjustmentsAreNotAppliedTwiceAndRefundSignsArePreserved() throws Exception {
    var raw = UUID.randomUUID();
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(raw));
    String csv =
        java.nio.file.Files.readString(
            java.nio.file.Path.of(
                "src/test/resources/fixtures/lightspeed/sale-items-verified-adjustments.csv"));
    new LightspeedSaleItemIngestService(ingestion, canonical, new LightspeedSaleItemCsvParser())
        .ingest(
            new com.fasterxml.jackson.databind.ObjectMapper()
                .writeValueAsBytes(java.util.Map.of("attachment", java.util.Map.of("data", csv))));
    var inputs = org.mockito.ArgumentCaptor.forClass(SaleItemInput.class);
    verify(canonical, org.mockito.Mockito.times(9)).record(inputs.capture());
    org.assertj.core.api.Assertions.assertThat(inputs.getAllValues())
        .filteredOn(v -> v.receiptLineId().equals("27919574010001"))
        .singleElement()
        .satisfies(
            v -> {
              org.assertj.core.api.Assertions.assertThat(v.amount()).isEqualByComparingTo("39.6");
              org.assertj.core.api.Assertions.assertThat(v.saleNumber()).isNull();
              org.assertj.core.api.Assertions.assertThat(v.adjustment().amountIncTax())
                  .isEqualByComparingTo("-26.4");
            });
    org.assertj.core.api.Assertions.assertThat(inputs.getAllValues())
        .filteredOn(v -> v.receiptLineId().equals("27902006600001"))
        .singleElement()
        .satisfies(
            v -> {
              org.assertj.core.api.Assertions.assertThat(v.quantitySold())
                  .isEqualByComparingTo("-1");
              org.assertj.core.api.Assertions.assertThat(v.amount()).isEqualByComparingTo("-85.43");
              org.assertj.core.api.Assertions.assertThat(v.adjustment().type())
                  .isEqualTo("Surcharge");
            });
  }

  @Test
  void persistsRawThenParsesAndCanonicalizes() {
    UUID rawId = UUID.randomUUID();
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(rawId));
    when(parser.parse(any())).thenReturn(List.of(item()));

    service().ingest(body());

    verify(ingestion)
        .ingestDeliveryForProcessing(
            eq("LIGHTSPEED"),
            eq("lightspeed-sale-items"),
            eq(FetchMethod.FILE_EXPORT),
            eq("application/json"),
            any(),
            eq(StandardCharsets.UTF_8.name()),
            eq("lightspeed-sale-items"));
    verify(canonical).record(any(SaleItemInput.class));
    verify(ingestion)
        .recordProcessingStage(
            eq(rawId), eq(IngestionStageKind.PARSED), eq(IngestionStageOutcome.SUCCESS));
    verify(ingestion)
        .recordProcessingStage(
            eq(rawId), eq(IngestionStageKind.CANONICALIZED), eq(IngestionStageOutcome.SUCCESS));
  }

  @Test
  void recordsEmptyParseWithoutFabricatingCanonicalRows() {
    UUID rawId = UUID.randomUUID();
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(rawId));
    when(parser.parse(any())).thenReturn(List.of());

    service().ingest(body());

    verify(ingestion)
        .recordProcessingStage(
            eq(rawId), eq(IngestionStageKind.PARSED), eq(IngestionStageOutcome.EMPTY));
    verify(ingestion)
        .recordProcessingStage(
            eq(rawId), eq(IngestionStageKind.CANONICALIZED), eq(IngestionStageOutcome.EMPTY));
    verify(canonical, never()).record(any());
  }

  @Test
  void recordsParseFailure() {
    UUID rawId = UUID.randomUUID();
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(rawId));
    when(parser.parse(any())).thenThrow(new RuntimeException("boom"));

    assertThatThrownBy(() -> service().ingest(body())).isInstanceOf(RuntimeException.class);

    verify(ingestion)
        .recordProcessingStage(
            eq(rawId),
            eq(IngestionStageKind.PARSED),
            eq(IngestionStageOutcome.FAILED),
            org.mockito.ArgumentMatchers.any());
    verify(ingestion, never())
        .recordProcessingStage(any(), eq(IngestionStageKind.CANONICALIZED), any());
  }

  @Test
  void extractsAttachmentDataBeyondDefaultJacksonStringLimit() {
    UUID rawId = UUID.randomUUID();
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(rawId));
    when(parser.parse(any())).thenReturn(List.of());

    String large = "x".repeat(21 * 1024 * 1024);
    byte[] big = ("{\"attachment\":{\"data\":\"" + large + "\"}}").getBytes(StandardCharsets.UTF_8);

    service().ingest(big);

    verify(parser).parse(any());
  }

  @Test
  void legacyBackfillIsHeldBeforeParsingOrWriting() {
    UUID rawId = UUID.randomUUID();
    service().backfill(new RawLedgerQuery.RawPayload(rawId, body()));
    org.mockito.Mockito.verifyNoInteractions(parser, canonical);
    verify(ingestion).recordQualification(eq(rawId), eq("LEGACY_SALE_ITEM_REPLAY_WITHHELD"), any());
    verify(ingestion)
        .recordProcessingStage(
            eq(rawId),
            eq(IngestionStageKind.CANONICALIZED),
            eq(IngestionStageOutcome.FAILED),
            any());
  }

  @Test
  void refusesConflictingComponentsBeforeCanonicalWritesButKeepsRecoveryPreview() throws Exception {
    UUID rawId = UUID.randomUUID();
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(rawId));
    String csv =
        "Sales Data Receipt Line ID,Sales Data Sale Closed Date,Sales Data Product Quantity,Sales Data Total Inc Tax,Sales Data Total Tax,Sales Adjustments Adjustment Reason\n"
            + "L1,2026-10-21,1,20,2,discount\nL1,2026-10-21,1,20,2,surcharge\n";
    byte[] body =
        new com.fasterxml.jackson.databind.ObjectMapper()
            .writeValueAsBytes(java.util.Map.of("attachment", java.util.Map.of("data", csv)));
    var real =
        new LightspeedSaleItemIngestService(
            ingestion, canonical, new LightspeedSaleItemCsvParser());
    org.assertj.core.api.Assertions.assertThat(
            real.preview(new RawLedgerQuery.RawPayload(rawId, body)))
        .hasSize(2);
    assertThatThrownBy(() -> real.ingest(body)).hasMessageContaining("Conflicting rows");
    verify(canonical, never()).record(any());
    verify(ingestion)
        .recordProcessingStage(
            org.mockito.ArgumentMatchers.eq(rawId),
            org.mockito.ArgumentMatchers.eq(IngestionStageKind.PARSED),
            org.mockito.ArgumentMatchers.eq(IngestionStageOutcome.FAILED),
            org.mockito.ArgumentMatchers.any());
  }

  @Test
  void identicalTenderJoinsAreCanonicalizedOnlyOnce() {
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(UUID.randomUUID()));
    when(parser.parse(any())).thenReturn(List.of(item(), item()));
    service().ingest(body());
    verify(canonical).record(any());
  }

  @Test
  void receiptNumbersFromTheMappingFeedAreNotQualifiedOnSaleItemRuns() {
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(UUID.randomUUID()));
    when(parser.parse(any())).thenReturn(List.of(item(null, "Example Staff")));
    service().ingest(body());
    verify(ingestion, never()).recordQualification(any(), any(), any());
    verify(canonical).record(any());
  }

  @Test
  void unobservedStaffNameRemainsANote() {
    UUID rawId = UUID.randomUUID();
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(rawId));
    when(parser.parse(any())).thenReturn(List.of(item(null, null)));
    service().ingest(body());
    verify(ingestion)
        .recordQualification(
            eq(rawId),
            eq("SALE_ITEM_METADATA_UNOBSERVED"),
            eq(
                "Delivery has 1 lines without staff name; prior values are retained where available, otherwise unknown."));
  }

  @Test
  void absentReviewedColumnsAreRecordedAsANoteNotSilentlyNulled() {
    UUID rawId = UUID.randomUUID();
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(rawId));
    when(parser.requireLiveReportColumns(any())).thenReturn(List.of("Products POS Category Name"));
    when(parser.parse(any())).thenReturn(List.of(item(null, "Example Staff")));
    service().ingest(body());
    verify(ingestion)
        .recordQualification(
            eq(rawId),
            eq("SALE_ITEM_COLUMNS_UNOBSERVED"),
            eq(
                "Report omits reviewed columns Products POS Category Name; those fields are recorded as unknown for lines in this delivery."));
    verify(canonical).record(any());
  }

  @Test
  void redeliveredPayloadIsNotProcessedAgain() {
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.empty());
    service().ingest(body());
    verify(parser, never()).parse(any());
    verify(ingestion, never()).recordProcessingStage(any(), any(), any());
    verify(canonical, never()).record(any());
  }
}
