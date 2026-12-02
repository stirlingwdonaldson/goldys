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

/**
 * Lightspeed "sales-details" webhook pipeline: persist the Looker envelope byte-faithfully, then
 * parse the embedded CSV and record one canonical sale line item per receipt line.
 *
 * <p>The report must be scheduled without the {@code Product Salelines → Product ID} field; that
 * join silently drops ~92% of rows (see the design spec).
 */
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
    UUID rawId =
        ingestion.ingestPushForProcessing(
            "LIGHTSPEED",
            "lightspeed-sale-items",
            csv ? FetchMethod.MANUAL : FetchMethod.FILE_EXPORT,
            csv ? "text/csv" : "application/json",
            body,
            StandardCharsets.UTF_8.name(),
            "lightspeed-sale-items");

    List<LightspeedSaleItem> items;
    try {
      items = csv ? validateItems(body) : parseItems(body);
    } catch (RuntimeException e) {
      ingestion.recordProcessingStage(
          rawId, IngestionStageKind.PARSED, IngestionStageOutcome.FAILED, e);
      throw e;
    }
    ingestion.recordProcessingStage(
        rawId,
        IngestionStageKind.PARSED,
        items.isEmpty() ? IngestionStageOutcome.EMPTY : IngestionStageOutcome.SUCCESS);

    long missingReceipts =
        items.stream().filter(it -> it.saleNumber() == null || it.saleNumber().isBlank()).count();
    long missingStaff =
        items.stream().filter(it -> it.staffName() == null || it.staffName().isBlank()).count();
    if (missingReceipts > 0 || missingStaff > 0) {
      ingestion.recordQualification(
          rawId,
          "SALE_ITEM_METADATA_UNOBSERVED",
          "Delivery has "
              + missingReceipts
              + " lines without receipt number and "
              + missingStaff
              + " without staff name; prior values are retained where available, otherwise unknown."
              + " Receipt-specific coverage remains unverified.");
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

  /** Legacy broad replay cannot establish whether retained facts precede a correction. */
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

  /** Parse and validate a retained report without changing ledger/canonical state. */
  public List<LightspeedSaleItem> preview(RawLedgerQuery.RawPayload payload) {
    List<LightspeedSaleItem> items = parseRows(payload.bytes());
    for (LightspeedSaleItem item : items) {
      if (item.quantity() == null || item.amount() == null)
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH", "Sale-item quantity or amount is missing");
    }
    return items;
  }

  /** Targeted recovery never replaces an existing source fact and propagates every failure. */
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

  private List<LightspeedSaleItem> parseItems(byte[] body) {
    return validateItems(LightspeedEnvelope.csv(body));
  }

  private List<LightspeedSaleItem> validateItems(byte[] csv) {
    parser.requireReceiptLineGrain(csv);
    List<LightspeedSaleItem> out = parser.parse(csv);
    // Tender joins repeat whole items. Distinct components need a verified aggregation contract.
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
