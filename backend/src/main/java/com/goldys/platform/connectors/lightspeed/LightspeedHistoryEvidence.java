package com.goldys.platform.connectors.lightspeed;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.CanonicalSaleItemRepair.Snapshot;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.RawLedgerQuery;
import java.math.BigDecimal;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.springframework.stereotype.Service;

/**
 * Versioned operation receipts: committed versions, never raw-id guesses, authorize compensation.
 */
@Service
class LightspeedHistoryEvidence {
  static final String BATCH = "lightspeed-history-recovery-batch";
  static final String INTENT = "lightspeed-history-compensation-intent";
  static final String RESULT = "lightspeed-history-compensation-result";
  static final String POLICY = "lightspeed-history-batch-v1";
  final ObjectMapper mapper;
  final RawLedgerQuery ledger;
  private final IngestionService ingestion;
  private final LightspeedHistoryManifest manifest;

  LightspeedHistoryEvidence(
      ObjectMapper mapper,
      RawLedgerQuery ledger,
      IngestionService ingestion,
      LightspeedHistoryManifest manifest) {
    this.mapper = mapper;
    this.ledger = ledger;
    this.ingestion = ingestion;
    this.manifest = manifest;
  }

  UUID store(String kind, String ref, Object body) {
    return ingestion.ingestRecoveryReceipt(kind, ref, json(body));
  }

  UUID batch(
      UUID planId, UUID csvId, LightspeedHistoryRecovery.Preview preview, List<Change> changes) {
    var plan = ledger.lightspeedRecoveryEvidence(planId, "lightspeed-history-recovery-plan");
    return store(
        BATCH,
        "history-batch:" + planId,
        new Batch(
            POLICY,
            planId,
            plan.sha256(),
            csvId,
            preview.plan().exportSha256(),
            preview.sha256(),
            preview.plan().stateSha256(),
            preview.plan().mode(),
            changes));
  }

  Proof proof(UUID id) {
    var raw = ledger.lightspeedRecoveryEvidence(id, BATCH);
    Batch batch = parse(raw.bytes(), Batch.class);
    if (!POLICY.equals(batch.policy())
        || batch.changes() == null
        || batch.changes().isEmpty()
        || batch.changes().size() > 25
        || batch.mode() == null)
      throw new IllegalArgumentException("Invalid committed recovery batch schema");
    var planRaw =
        ledger.lightspeedRecoveryEvidence(batch.planRawId(), "lightspeed-history-recovery-plan");
    Operation operation = parse(planRaw.bytes(), Operation.class);
    var preview = operation.preview();
    var csv =
        ledger.lightspeedRecoveryEvidence(operation.csvRawId(), "lightspeed-history-recovery");
    var export = manifest.load(csv.bytes());
    if (!"goldys-history-20261126-v2".equals(preview.plan().policy())
        || preview.plan().rows() != export.rows().size()
        || preview.plan().pending() != preview.plan().changeIds().size()
        || preview.plan().changeIds().stream().distinct().count() != preview.plan().pending()
        || !planRaw.sha256().equals(batch.planSha256())
        || !operation.csvRawId().equals(batch.csvRawId())
        || !hash(preview.plan()).equals(preview.sha256())
        || !preview.sha256().equals(batch.previewSha256())
        || !preview.plan().exportSha256().equals(export.sha256())
        || !export.sha256().equals(batch.csvSha256())
        || !preview.plan().stateSha256().equals(batch.baselineSha256())
        || preview.plan().mode() != batch.mode()
        || !Objects.equals(raw.sourceRecordRef(), "history-batch:" + batch.planRawId()))
      throw new IllegalArgumentException("Recovery operation evidence binding failed");
    var selected = preview.plan().changeIds().stream().limit(2000).toList();
    var rows = new java.util.HashMap<String, LightspeedSaleItem>();
    export.rows().forEach(r -> rows.put(r.receiptLineId(), r));
    var seen = new java.util.HashSet<String>();
    for (var change : batch.changes()) {
      if (change == null || change.after() == null)
        throw new IllegalArgumentException("Recovery receipt lacks produced version");
      var after = change.after();
      var ref = after.fact().receiptLineId();
      var source = rows.get(ref);
      if (!seen.add(ref)
          || !selected.contains(ref)
          || source == null
          || !"LIGHTSPEED".equals(after.fact().sourceSystem())
          || !after.fact().rawRecordId().equals(batch.csvRawId())
          || !Objects.equals(after.fact().tradingDate(), source.saleDate())
          || !same(after.fact().quantitySold(), source.quantity())
          || !same(after.fact().amount(), source.amount())
          || !same(after.fact().totalTax(), source.totalTax())
          || (batch.mode() == LightspeedHistoryRecovery.Mode.MISSING
              ? change.before() != null
              : change.before() == null || !manifest.approvedCorrection(change.before(), source)))
        throw new IllegalArgumentException(
            "Recovery receipt identity or before-version proof failed");
    }
    return new Proof(raw.id(), raw.sha256(), batch);
  }

  byte[] json(Object value) {
    try {
      return mapper.writeValueAsBytes(value);
    } catch (java.io.IOException e) {
      throw new IllegalStateException("Cannot encode recovery evidence", e);
    }
  }

  String hash(Object value) {
    return LightspeedHistoricalRepair.sha256(json(value));
  }

  <T> T parse(byte[] bytes, Class<T> type) {
    try {
      return mapper
          .readerFor(type)
          .with(com.fasterxml.jackson.databind.DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
          .with(
              com.fasterxml.jackson.databind.DeserializationFeature
                  .FAIL_ON_MISSING_CREATOR_PROPERTIES)
          .with(com.fasterxml.jackson.core.JsonParser.Feature.STRICT_DUPLICATE_DETECTION)
          .readValue(bytes);
    } catch (java.io.IOException | RuntimeException e) {
      throw new IllegalArgumentException("Invalid recovery evidence schema", e);
    }
  }

  private static boolean same(BigDecimal a, BigDecimal b) {
    return a != null && b != null && a.compareTo(b) == 0;
  }

  record Operation(LightspeedHistoryRecovery.Preview preview, UUID csvRawId) {}

  record Change(Snapshot before, Snapshot after) {}

  record Batch(
      String policy,
      UUID planRawId,
      String planSha256,
      UUID csvRawId,
      String csvSha256,
      String previewSha256,
      String baselineSha256,
      LightspeedHistoryRecovery.Mode mode,
      List<Change> changes) {}

  record Proof(UUID receiptRawId, String receiptSha256, Batch batch) {}
}
