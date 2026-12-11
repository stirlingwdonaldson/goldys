package com.goldys.platform.connectors.lightspeed;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.CanonicalPaymentIngest;
import com.goldys.platform.canonical.PaymentInput;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.IngestionStageKind;
import com.goldys.platform.ingestion.IngestionStageOutcome;
import com.goldys.platform.ingestion.PaymentImportIssues;
import com.goldys.platform.ingestion.RawLedgerQuery;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class LightspeedPaymentIngestServiceTest {

  @Mock IngestionService ingestion;
  @Mock CanonicalPaymentIngest canonical;
  @Mock LightspeedPaymentCsvParser parser;
  @Mock PaymentImportIssues issues;

  private LightspeedPaymentIngestService service() {
    return new LightspeedPaymentIngestService(ingestion, canonical, parser, issues);
  }

  private static LightspeedPaymentCsvParser.Report report(List<LightspeedPayment> payments) {
    return new LightspeedPaymentCsvParser.Report(
        payments,
        List.of(),
        java.util.stream.LongStream.range(2, payments.size() + 2).boxed().toList(),
        payments.size() + 1);
  }

  private static byte[] body() {
    return "{\"attachment\":{\"data\":\"csv\"}}".getBytes(StandardCharsets.UTF_8);
  }

  private static LightspeedPayment payment() {
    return new LightspeedPayment(
        LocalDate.parse("2026-09-19"),
        "SP-100 0919000001",
        "Tyro",
        "Tyro",
        "4",
        null,
        null,
        new BigDecimal("222"),
        BigDecimal.ZERO,
        new BigDecimal("222"),
        BigDecimal.ZERO,
        4,
        0,
        "Reconciled",
        "BAR_2",
        "BAR.2",
        "Example Staff",
        null,
        "96181",
        null);
  }

  @Test
  void persistsRawThenParsesAndCanonicalizes() {
    UUID rawId = UUID.randomUUID();
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(rawId));
    when(parser.parseReport(any())).thenReturn(report(List.of(payment())));

    service().ingest(body());

    verify(ingestion)
        .ingestDeliveryForProcessing(
            eq("LIGHTSPEED"),
            eq("lightspeed-payments"),
            eq(FetchMethod.FILE_EXPORT),
            eq("application/json"),
            any(),
            eq(StandardCharsets.UTF_8.name()),
            eq("lightspeed-payments"));
    verify(canonical).record(any(PaymentInput.class));
    verify(ingestion)
        .recordProcessingStage(
            eq(rawId), eq(IngestionStageKind.PARSED), eq(IngestionStageOutcome.SUCCESS));
    verify(ingestion)
        .recordProcessingStage(
            eq(rawId), eq(IngestionStageKind.CANONICALIZED), eq(IngestionStageOutcome.SUCCESS));
  }

  @Test
  void retainsRawAndQuarantinesBadRowBeforePublishingValidPayments() throws Exception {
    UUID rawId = UUID.randomUUID();
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(rawId));
    String csv =
        Files.readString(Path.of("src/test/resources/fixtures/lightspeed/payments_sample.csv"))
            .replace("SP-101 0920000002", "");
    byte[] envelope =
        new ObjectMapper().writeValueAsBytes(Map.of("attachment", Map.of("data", csv)));
    var realParserService =
        new LightspeedPaymentIngestService(
            ingestion, canonical, new LightspeedPaymentCsvParser(), issues);

    realParserService.ingest(envelope);

    verify(ingestion)
        .ingestDeliveryForProcessing(any(), any(), any(), any(), eq(envelope), any(), any());
    var order = inOrder(issues, canonical);
    order
        .verify(issues)
        .recordRejections(
            rawId,
            List.of(
                new PaymentImportIssues.RowRejection(
                    4, "MISSING_SALE_NUMBER", LocalDate.parse("2026-09-20"))));
    order.verify(canonical, times(2)).record(any());
    verify(ingestion).recordQualification(eq(rawId), eq("PAYMENT_ROWS_QUARANTINED"), any());
    verify(ingestion)
        .recordProcessingStage(
            rawId, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS);
  }

  @Test
  void recordsEmptyParseWithoutFabricatingCanonicalRows() {
    UUID rawId = UUID.randomUUID();
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(rawId));
    when(parser.parseReport(any())).thenReturn(report(List.of()));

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
    when(parser.parseReport(any())).thenThrow(new RuntimeException("boom"));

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
  void publicationFailureRetainsWholeReportQualificationForExplicitRetry() {
    UUID rawId = UUID.randomUUID();
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(rawId));
    when(parser.parseReport(any())).thenReturn(report(List.of(payment())));
    doThrow(new IllegalStateException("Storage unavailable")).when(canonical).record(any());

    assertThatThrownBy(() -> service().ingest(body())).isInstanceOf(IllegalStateException.class);

    verify(issues)
        .recordRejections(
            rawId,
            List.of(
                new PaymentImportIssues.RowRejection(
                    2, "PAYMENT_PUBLICATION_FAILED", LocalDate.parse("2026-09-19"))));
    verify(ingestion)
        .recordProcessingStage(
            eq(rawId),
            eq(IngestionStageKind.CANONICALIZED),
            eq(IngestionStageOutcome.FAILED),
            any());
  }

  @Test
  void backfillIsWithheldBeforeParsingOrWriting() {
    UUID rawId = UUID.randomUUID();
    assertThatThrownBy(() -> service().backfill(new RawLedgerQuery.RawPayload(rawId, body())))
        .hasFieldOrPropertyWithValue("failureType", "PAYMENT_REPLAY_WITHHELD");
    verify(canonical, never()).record(any());
    verify(canonical, never()).recordMissing(any(), any());
    verify(parser, never()).parseReport(any());
  }

  @Test
  void rejectsEvenIdenticalRepeatedRowsWithoutGuessingWhetherTheyAreSeparatePayments() {
    UUID rawId = UUID.randomUUID();
    when(ingestion.ingestDeliveryForProcessing(any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(java.util.Optional.of(rawId));
    when(parser.parseReport(any()))
        .thenThrow(new ConnectorFetchException("UNSAFE_PAYMENT_GRAIN", "Duplicate identity"));
    assertThatThrownBy(() -> service().ingest(body()))
        .hasFieldOrPropertyWithValue("failureType", "UNSAFE_PAYMENT_GRAIN");

    verify(canonical, never()).record(any());
    verify(canonical, never()).recordMissing(any(), any());
  }

  @Test
  void publicationFailureIsScopedToEachReportedPaymentDate() {
    var later =
        new LightspeedPayment(
            LocalDate.parse("2026-09-21"),
            "SP-101",
            "Cash",
            "Cash",
            "0",
            null,
            null,
            BigDecimal.TEN,
            BigDecimal.ZERO,
            BigDecimal.TEN,
            BigDecimal.ZERO,
            1,
            0,
            "Reconciled",
            "BAR_2",
            "BAR 2",
            null,
            null,
            "96181",
            null);

    assertThat(
            LightspeedPaymentIngestService.publicationFailures(
                report(List.of(later, payment(), payment()))))
        .containsExactly(
            new PaymentImportIssues.RowRejection(
                3, "PAYMENT_PUBLICATION_FAILED", LocalDate.parse("2026-09-19")),
            new PaymentImportIssues.RowRejection(
                2, "PAYMENT_PUBLICATION_FAILED", LocalDate.parse("2026-09-21")));
    assertThat(LightspeedPaymentIngestService.publicationFailures(report(List.of())))
        .containsExactly(
            new PaymentImportIssues.RowRejection(0, "PAYMENT_PUBLICATION_FAILED", null));
  }
}
