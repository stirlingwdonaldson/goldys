package com.goldys.platform.connectors.lightspeed;

import com.fasterxml.jackson.core.JsonFactory;
import com.fasterxml.jackson.core.StreamReadConstraints;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.CanonicalPaymentIngest;
import com.goldys.platform.canonical.PaymentInput;
import com.goldys.platform.canonical.PaymentRevisionHeldException;
import com.goldys.platform.canonical.PaymentRevisionHold;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.IngestionStageKind;
import com.goldys.platform.ingestion.IngestionStageOutcome;
import com.goldys.platform.ingestion.PaymentImportIssues;
import com.goldys.platform.ingestion.RawLedgerQuery;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class LightspeedPaymentIngestService {

  private static final ObjectMapper MAPPER =
      new ObjectMapper(
          JsonFactory.builder()
              .streamReadConstraints(
                  StreamReadConstraints.builder().maxStringLength(Integer.MAX_VALUE).build())
              .build());

  private final IngestionService ingestion;
  private final CanonicalPaymentIngest canonical;
  private final LightspeedPaymentCsvParser parser;
  private final PaymentImportIssues issues;

  public LightspeedPaymentIngestService(
      IngestionService ingestion,
      CanonicalPaymentIngest canonical,
      LightspeedPaymentCsvParser parser,
      PaymentImportIssues issues) {
    this.ingestion = ingestion;
    this.canonical = canonical;
    this.parser = parser;
    this.issues = issues;
  }

  public void ingest(byte[] body) {
    var delivery =
        ingestion.ingestDeliveryForProcessing(
            "LIGHTSPEED",
            "lightspeed-payments",
            FetchMethod.FILE_EXPORT,
            "application/json",
            body,
            StandardCharsets.UTF_8.name(),
            "lightspeed-payments");
    if (delivery.isEmpty()) return;
    UUID rawId = delivery.get();

    process(body, rawId);
  }

  private void process(byte[] body, UUID rawId) {
    LightspeedPaymentCsvParser.Report report;
    try {
      report = parseReport(body);
      issues.recordRejections(
          rawId,
          report.rejectedRows().stream()
              .map(
                  row ->
                      new PaymentImportIssues.RowRejection(
                          row.rowNumber(), row.reasonCode(), row.observedDate()))
              .toList());
      if (!report.rejectedRows().isEmpty())
        ingestion.recordQualification(
            rawId,
            "PAYMENT_ROWS_QUARANTINED",
            report.rejectedRows().size()
                + " payment rows quarantined; retained raw record: "
                + rawId);
    } catch (RuntimeException e) {
      issues.recordRejections(
          rawId, List.of(new PaymentImportIssues.RowRejection(0, "PAYMENT_REPORT_WITHHELD", null)));
      ingestion.recordProcessingStage(
          rawId, IngestionStageKind.PARSED, IngestionStageOutcome.FAILED, e);
      throw e;
    }
    ingestion.recordProcessingStage(
        rawId,
        IngestionStageKind.PARSED,
        report.payments().isEmpty() ? IngestionStageOutcome.EMPTY : IngestionStageOutcome.SUCCESS);

    try {
      recordHoldingRevisions(report, inputs(report.payments(), rawId), rawId);
    } catch (RuntimeException e) {
      issues.recordRejections(rawId, publicationFailures(report));
      ingestion.recordProcessingStage(
          rawId, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.FAILED, e);
      throw e;
    }
    ingestion.recordProcessingStage(
        rawId,
        IngestionStageKind.CANONICALIZED,
        report.payments().isEmpty() ? IngestionStageOutcome.EMPTY : IngestionStageOutcome.SUCCESS);
  }

  private void recordHoldingRevisions(
      LightspeedPaymentCsvParser.Report report, List<PaymentInput> inputs, UUID rawId) {
    var rows = new ArrayList<PaymentImportIssues.RowRejection>();
    var revisions = new ArrayList<PaymentRevisionHold>();
    for (int index = 0; index < inputs.size(); index++) {
      PaymentInput input = inputs.get(index);
      try {
        canonical.record(input);
      } catch (PaymentRevisionHeldException held) {
        revisions.add(held.hold());
        rows.add(
            new PaymentImportIssues.RowRejection(
                report.acceptedRowNumbers().get(index),
                "PAYMENT_REVISION_HELD",
                input.tradingDate()));
      }
    }
    if (rows.isEmpty()) return;
    issues.recordRejections(rawId, rows);
    ingestion.recordQualification(
        rawId,
        "PAYMENT_REVISION_HELD",
        PaymentRevisionHold.summary(revisions) + "; existing facts kept; raw record " + rawId);
  }

  static List<PaymentImportIssues.RowRejection> publicationFailures(
      LightspeedPaymentCsvParser.Report report) {
    var firstRowByDate = new java.util.TreeMap<java.time.LocalDate, Long>();
    for (int index = 0; index < report.payments().size(); index++)
      firstRowByDate.putIfAbsent(
          report.payments().get(index).createdDate(), report.acceptedRowNumbers().get(index));
    if (firstRowByDate.isEmpty())
      return List.of(new PaymentImportIssues.RowRejection(0, "PAYMENT_PUBLICATION_FAILED", null));
    return firstRowByDate.entrySet().stream()
        .map(
            day ->
                new PaymentImportIssues.RowRejection(
                    day.getValue(), "PAYMENT_PUBLICATION_FAILED", day.getKey()))
        .toList();
  }

  public void backfill(RawLedgerQuery.RawPayload payload) {
    throw new ConnectorFetchException(
        "PAYMENT_REPLAY_WITHHELD",
        "Payment history replay requires an observation-order contract; raw record "
            + payload.id());
  }

  LightspeedPaymentCsvParser.Report parseReport(byte[] body) {
    return parser.parseReport(extractCsv(body).getBytes(StandardCharsets.UTF_8));
  }

  static List<PaymentInput> inputs(List<LightspeedPayment> payments, UUID rawId) {
    return payments.stream()
        .map(
            p ->
                new PaymentInput(
                    "LIGHTSPEED",
                    p.createdDate(),
                    p.saleNumber(),
                    p.paymentTypeCode(),
                    p.paymentTypeName(),
                    p.paymentSourceType(),
                    p.lspayPaymentMode(),
                    p.clearingAccount(),
                    requiredAmount(p.amount()),
                    nz(p.tip()),
                    nz(p.tendered()),
                    nz(p.surcharge()),
                    nz(p.paymentCount()),
                    nz(p.tipCount()),
                    p.reconciled(),
                    p.registerCode(),
                    p.registerName(),
                    p.staffName(),
                    p.staffCode(),
                    p.siteId(),
                    p.customerName(),
                    rawId))
        .toList();
  }

  private static String extractCsv(byte[] body) {
    try {
      JsonNode root = MAPPER.readTree(body);
      String data = root.path("attachment").path("data").asText(null);
      if (data == null) {
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH", "No attachment.data in Lightspeed webhook payload");
      }
      return data;
    } catch (IOException e) {
      throw new ConnectorFetchException("CONNECTOR_SCHEMA_MISMATCH", "Non-JSON webhook payload", e);
    }
  }

  private static BigDecimal requiredAmount(BigDecimal value) {
    if (value == null)
      throw new ConnectorFetchException("CONNECTOR_SCHEMA_MISMATCH", "Payment amount is missing");
    return value;
  }

  private static BigDecimal nz(BigDecimal v) {
    return v == null ? BigDecimal.ZERO : v;
  }

  private static int nz(Integer v) {
    return v == null ? 0 : v;
  }
}
