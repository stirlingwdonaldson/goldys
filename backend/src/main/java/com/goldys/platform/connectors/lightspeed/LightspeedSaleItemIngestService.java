package com.goldys.platform.connectors.lightspeed;

import com.goldys.platform.canonical.CanonicalSaleItemIngest;
import com.goldys.platform.canonical.SaleItemInput;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.IngestionStageKind;
import com.goldys.platform.ingestion.IngestionStageOutcome;
import com.goldys.platform.ingestion.RawLedgerQuery;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class LightspeedSaleItemIngestService {

  private final IngestionService ingestion;
  private final CanonicalSaleItemIngest canonical;
  private final LightspeedSaleItemCsvParser parser;

  public LightspeedSaleItemIngestService(
      IngestionService ingestion,
      CanonicalSaleItemIngest canonical,
      LightspeedSaleItemCsvParser parser) {
    this.ingestion = ingestion;
    this.canonical = canonical;
    this.parser = parser;
  }

  public void ingest(byte[] body) {
    ingest(body, false);
  }

  public void ingestCsv(byte[] body) {
    ingest(body, true);
  }

  private void ingest(byte[] body, boolean csv) {
    UUID rawId;
    if (csv) {
      rawId =
          ingestion.ingestPushForProcessing(
              "LIGHTSPEED",
              "lightspeed-sale-items",
              FetchMethod.MANUAL,
              "text/csv",
              body,
              StandardCharsets.UTF_8.name(),
              "lightspeed-sale-items");
    } else {
      var delivery =
          ingestion.ingestDeliveryForProcessing(
              "LIGHTSPEED",
              "lightspeed-sale-items",
              FetchMethod.FILE_EXPORT,
              "application/json",
              body,
              StandardCharsets.UTF_8.name(),
              "lightspeed-sale-items");
      if (delivery.isEmpty()) return;
      rawId = delivery.get();
    }

    List<LightspeedSaleItem> items;
    List<String> unobservedColumns;
    try {
      byte[] report = csv ? body : LightspeedEnvelope.csv(body);
      parser.requireReceiptLineGrain(report);
      unobservedColumns = parser.requireLiveReportColumns(report);
      items = validateItems(report);
    } catch (RuntimeException e) {
      ingestion.recordProcessingStage(
          rawId, IngestionStageKind.PARSED, IngestionStageOutcome.FAILED, e);
      throw e;
    }
    ingestion.recordProcessingStage(
        rawId,
        IngestionStageKind.PARSED,
        items.isEmpty() ? IngestionStageOutcome.EMPTY : IngestionStageOutcome.SUCCESS);

    if (unobservedColumns != null && !unobservedColumns.isEmpty()) {
      ingestion.recordQualification(
          rawId,
          "SALE_ITEM_COLUMNS_UNOBSERVED",
          "Report omits reviewed columns "
              + String.join(", ", unobservedColumns)
              + "; those fields are recorded as unknown for lines in this delivery.");
    }

    long missingStaff =
        items.stream().filter(it -> it.staffName() == null || it.staffName().isBlank()).count();
    if (missingStaff > 0) {
      ingestion.recordQualification(
          rawId,
          "SALE_ITEM_METADATA_UNOBSERVED",
          "Delivery has "
              + missingStaff
              + " lines without staff name; prior values are retained where available, otherwise unknown.");
    }

    try {
      recordItems(items, rawId);
    } catch (RuntimeException e) {
      ingestion.recordProcessingStage(
          rawId, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.FAILED, e);
      throw e;
    }
    ingestion.recordProcessingStage(
        rawId,
        IngestionStageKind.CANONICALIZED,
        items.isEmpty() ? IngestionStageOutcome.EMPTY : IngestionStageOutcome.SUCCESS);
  }

  public void backfill(RawLedgerQuery.RawPayload payload) {
    ingestion.recordQualification(
        payload.id(),
        "LEGACY_SALE_ITEM_REPLAY_WITHHELD",
        "Unbounded sale-item replay is withheld to preserve newer facts; review one retained raw ID with the bounded insert-only recovery runner.");
    ingestion.recordProcessingStage(
        payload.id(),
        IngestionStageKind.CANONICALIZED,
        IngestionStageOutcome.FAILED,
        new ConnectorFetchException("LEGACY_SALE_ITEM_REPLAY_WITHHELD", "Legacy replay withheld"));
  }

  public List<LightspeedSaleItem> preview(RawLedgerQuery.RawPayload payload) {
    List<LightspeedSaleItem> items = parseRows(payload.bytes());
    for (LightspeedSaleItem item : items) {
      if (item.quantity() == null || item.amount() == null)
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH", "Sale-item quantity or amount is missing");
    }
    return items;
  }

  public int recoverMissing(RawLedgerQuery.RawPayload payload, List<LightspeedSaleItem> items) {
    int inserted = 0;
    try {
      for (LightspeedSaleItem item : items) {
        if (canonical.recordMissing(input(item, payload.id()))) inserted++;
      }
    } catch (RuntimeException e) {
      ingestion.recordProcessingStage(
          payload.id(), IngestionStageKind.CANONICALIZED, IngestionStageOutcome.FAILED);
      throw e;
    }
    ingestion.recordProcessingStage(
        payload.id(),
        IngestionStageKind.CANONICALIZED,
        items.isEmpty() ? IngestionStageOutcome.EMPTY : IngestionStageOutcome.SUCCESS);
    return inserted;
  }

  private List<LightspeedSaleItem> parseRows(byte[] body) {
    byte[] csv = LightspeedEnvelope.csv(body);
    parser.requireReceiptLineGrain(csv);
    return parser.parse(csv);
  }

  private List<LightspeedSaleItem> validateItems(byte[] csv) {
    parser.requireReceiptLineGrain(csv);
    List<LightspeedSaleItem> out = parser.parse(csv);
    java.util.Map<String, LightspeedSaleItem> distinct = new java.util.LinkedHashMap<>();
    for (LightspeedSaleItem item : out) {
      if (item.quantity() == null || item.amount() == null)
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH", "Sale-item quantity or amount is missing");
      LightspeedSaleItem previous = distinct.putIfAbsent(item.receiptLineId(), item);
      if (previous != null && !previous.equals(item)) {
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH",
            "Conflicting rows for one Lightspeed receipt line; report grain needs review");
      }
    }
    return List.copyOf(distinct.values());
  }

  private void recordItems(List<LightspeedSaleItem> items, UUID rawId) {
    for (LightspeedSaleItem it : items) {
      if (it.quantity() == null || it.amount() == null) {
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH", "Sale-item quantity or amount is missing");
      }
      canonical.record(input(it, rawId));
    }
  }

  static SaleItemInput input(LightspeedSaleItem it, UUID rawId) {
    return new SaleItemInput(
        "LIGHTSPEED",
        it.receiptLineId(),
        it.saleDate(),
        it.saleNumber(),
        it.itemName(),
        it.productNumber(),
        it.sku(),
        it.categoryName(),
        it.quantity(),
        it.amount(),
        it.soldPriceIncTax(),
        it.totalTax(),
        it.costIncTax(),
        it.orderType(),
        it.saleType(),
        it.staffName(),
        it.registerName(),
        it.tableNumber(),
        rawId,
        it.adjustment(),
        it.siteNumber(),
        it.saleClosedTenMinuteTime());
  }
}
