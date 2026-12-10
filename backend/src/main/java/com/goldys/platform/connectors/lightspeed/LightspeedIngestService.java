package com.goldys.platform.connectors.lightspeed;

import com.goldys.platform.canonical.CanonicalDailySalesIngest;
import com.goldys.platform.canonical.DailySalesInput;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.IngestionStageKind;
import com.goldys.platform.ingestion.IngestionStageOutcome;
import com.goldys.platform.ingestion.RawLedgerQuery;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class LightspeedIngestService {
  private final IngestionService ingestion;
  private final CanonicalDailySalesIngest canonical;
  private final LightspeedInsightsCsvParser parser;

  public LightspeedIngestService(
      IngestionService ingestion,
      CanonicalDailySalesIngest canonical,
      LightspeedInsightsCsvParser parser) {
    this.ingestion = ingestion;
    this.canonical = canonical;
    this.parser = parser;
  }

  public void ingest(byte[] body) {
    var delivery =
        ingestion.ingestDeliveryForProcessing(
            "LIGHTSPEED",
            "lightspeed-insights",
            FetchMethod.FILE_EXPORT,
            "application/json",
            body,
            StandardCharsets.UTF_8.name(),
            "lightspeed-insights");
    if (delivery.isEmpty()) return;
    UUID rawId = delivery.get();
    parseAndRecord(body, rawId);
  }

  public void backfill(List<RawLedgerQuery.RawPayload> payloads) {
    for (RawLedgerQuery.RawPayload payload : payloads) {
      parseAndRecord(payload.bytes(), payload.id());
    }
  }

  private void parseAndRecord(byte[] body, UUID rawId) {
    List<LightspeedInsightsSale> sales;
    try {
      sales = parser.parse(LightspeedEnvelope.csv(body));
    } catch (RuntimeException e) {
      ingestion.recordProcessingStage(
          rawId, IngestionStageKind.PARSED, IngestionStageOutcome.FAILED, e);
      throw e;
    }
    IngestionStageOutcome outcome =
        sales.isEmpty() ? IngestionStageOutcome.EMPTY : IngestionStageOutcome.SUCCESS;
    ingestion.recordProcessingStage(rawId, IngestionStageKind.PARSED, outcome);
    try {
      for (LightspeedInsightsSale sale : sales) {
        canonical.record(
            new DailySalesInput(
                "LIGHTSPEED",
                sale.saleClosedDate(),
                sale.totalIncTax(),
                sale.totalTax(),
                sale.netTotal(),
                rawId));
      }
    } catch (RuntimeException e) {
      ingestion.recordProcessingStage(
          rawId, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.FAILED, e);
      throw e;
    }
    ingestion.recordProcessingStage(rawId, IngestionStageKind.CANONICALIZED, outcome);
    if (sales.isEmpty())
      ingestion.recordQualification(
          rawId,
          "DAILY_SALES_EMPTY_UNVERIFIED",
          "Empty report supplies no dated zero totals; previous daily facts remain unchanged.");
  }
}
