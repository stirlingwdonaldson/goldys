package com.goldys.platform.ingestion;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class RawLedgerQuery {
  private final RawRecordRepository rawRecords;
  private final PaymentRecoveryLimits paymentRecoveryLimits;

  public RawLedgerQuery(
      RawRecordRepository rawRecords, PaymentRecoveryLimits paymentRecoveryLimits) {
    this.rawRecords = rawRecords;
    this.paymentRecoveryLimits = paymentRecoveryLimits;
  }

  public List<RawPayload> rawPayloadsForSource(String sourceSystem) {
    return rawRecords.findBySourceSystem(sourceSystem).stream()
        .map(r -> new RawPayload(r.id(), r.payloadBytes()))
        .toList();
  }

  public List<RawPayload> rawPayloadsForSource(String sourceSystem, String contentType) {
    return rawRecords.findBySourceSystemAndContentType(sourceSystem, contentType).stream()
        .map(r -> new RawPayload(r.id(), r.payloadBytes()))
        .toList();
  }

  public List<UUID> rawRecordIdsForFetcher(String fetcherIdentity) {
    return rawRecords.findIdsByFetcherIdentity(fetcherIdentity);
  }

  public byte[] payloadBytes(UUID id) {
    return rawRecords.findById(id).map(RawRecord::payloadBytes).orElse(null);
  }

  public RawPayload paymentReport(UUID id) {
    var record =
        rawRecords
            .findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Unknown payment report"));
    if (!record.sourceSystem().equals("LIGHTSPEED")
        || !record.fetcherIdentity().equals("lightspeed-payments")
        || !record.contentType().equals("application/json")
        || record.payloadByteLength() > paymentRecoveryLimits.maxBytes())
      throw new IllegalArgumentException(
          "Expected a retained Lightspeed payment report within configured recovery limit");
    byte[] bytes = record.payloadBytes();
    if (bytes.length != record.payloadByteLength()
        || !RawPayloadService.sha256Hex(bytes).equals(record.payloadSha256()))
      throw new IllegalArgumentException("Payment report byte integrity failed");
    return new RawPayload(record.id(), bytes);
  }

  public RawPayload invoiceCsv(UUID id) {
    RawRecord record =
        rawRecords
            .findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Unknown invoice CSV raw record"));
    if (!record.sourceSystem().equals("CTB")
        || !record.fetcherIdentity().equals("ctb-invoices")
        || !record.contentType().equals("text/csv")
        || record.payloadByteLength() > 2_000_000)
      throw new IllegalArgumentException("Expected a retained CTB invoice CSV within 2 MB");
    return new RawPayload(record.id(), record.payloadBytes());
  }

  public RawPayload invoicePdf(UUID id) {
    RawRecord record =
        rawRecords
            .findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Unknown invoice PDF raw record"));
    if (!record.sourceSystem().equals("CTB") || !record.contentType().equals("application/pdf")) {
      throw new IllegalArgumentException("Replay requires a retained CTB invoice PDF");
    }
    return new RawPayload(record.id(), record.payloadBytes());
  }

  public RecoveryPayload lightspeedRecoveryEvidence(UUID id, String fetcher) {
    int limit =
        switch (fetcher) {
          case "lightspeed-history-recovery" -> 25_000_000;
          case "lightspeed-history-recovery-plan" -> 8_000_000;
          case "lightspeed-history-recovery-batch",
              "lightspeed-history-compensation-intent",
              "lightspeed-history-compensation-result" ->
              512_000;
          default -> throw new IllegalArgumentException("Unsupported recovery evidence kind");
        };
    var record =
        rawRecords
            .findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Unknown recovery evidence"));
    String type = fetcher.equals("lightspeed-history-recovery") ? "text/csv" : "application/json";
    if (!record.sourceSystem().equals("LIGHTSPEED")
        || !record.fetcherIdentity().equals(fetcher)
        || !record.contentType().equals(type)
        || record.payloadByteLength() > limit)
      throw new IllegalArgumentException("Recovery evidence source, kind or size mismatch");
    byte[] bytes = record.payloadBytes();
    if (bytes.length != record.payloadByteLength()
        || !RawPayloadService.sha256Hex(bytes).equals(record.payloadSha256()))
      throw new IllegalArgumentException("Recovery evidence byte integrity failed");
    return new RecoveryPayload(
        record.id(), record.payloadSha256(), bytes, record.sourceRecordRef());
  }

  public RawPayload ctbInventoryPage(UUID id, String fetcher, String parentRef) {
    if (!java.util.Set.of("ctb-stocktakes", "ctb-stocktake-detail", "ctb-wastage-detail")
        .contains(fetcher))
      throw new IllegalArgumentException("Unsupported inventory evidence kind");
    rawRecords
        .boundedCtbInventoryPageId(id, fetcher, parentRef)
        .orElseThrow(
            () ->
                new IllegalArgumentException(
                    "Inventory evidence source, kind, parent or size mismatch"));
    var record =
        rawRecords
            .findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Unknown retained inventory page"));
    if (!record.sourceSystem().equals("CTB")
        || record.fetchMethod() != FetchMethod.API
        || !record.fetcherIdentity().equals(fetcher)
        || !record.contentType().startsWith("application/json")
        || (parentRef != null && !parentRef.equals(record.sourceRecordRef()))
        || record.payloadByteLength() > 4_000_000)
      throw new IllegalArgumentException(
          "Inventory evidence source, kind, parent or size mismatch");
    byte[] bytes = record.payloadBytes();
    if (bytes.length != record.payloadByteLength()
        || !RawPayloadService.sha256Hex(bytes).equals(record.payloadSha256()))
      throw new IllegalArgumentException("Inventory evidence byte integrity failed");
    return new RawPayload(record.id(), bytes);
  }

  public TandaPage tandaPage(UUID id) {
    var record =
        rawRecords
            .findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Unknown retained Tanda page"));
    if (!record.sourceSystem().equals("TANDA")
        || record.fetchMethod() != FetchMethod.API
        || !record.contentType().equals("application/json")
        || !record.fetcherIdentity().startsWith("tanda-")
        || record.payloadByteLength() > 16 * 1024 * 1024)
      throw new IllegalArgumentException("Tanda page source, kind or size mismatch");
    byte[] bytes = record.payloadBytes();
    if (bytes.length != record.payloadByteLength()
        || !RawPayloadService.sha256Hex(bytes).equals(record.payloadSha256()))
      throw new IllegalArgumentException("Tanda page byte integrity failed");
    return new TandaPage(
        record.id(),
        record.ingestionRunId(),
        record.payloadSha256(),
        bytes,
        record.fetcherIdentity().substring(6),
        record.sourceRecordRef(),
        record.fetchedAt());
  }

  public record TandaPage(
      UUID id,
      UUID runId,
      String sha256,
      byte[] bytes,
      String dataset,
      String request,
      Instant fetchedAt) {}

  public record RecoveryPayload(UUID id, String sha256, byte[] bytes, String sourceRecordRef) {}

  public RawRecordRef rawRecordRef(UUID id) {
    return rawRecords
        .findById(id)
        .map(r -> new RawRecordRef(r.id(), r.sourceRecordRef(), r.fetchedAt()))
        .orElseThrow(() -> new IllegalArgumentException("Raw response was not stored"));
  }

  public List<RawPayload> rawPayloadsForFetcher(String sourceSystem, String fetcherIdentity) {
    return rawRecords.findBySourceSystemAndFetcherIdentity(sourceSystem, fetcherIdentity).stream()
        .map(r -> new RawPayload(r.id(), r.payloadBytes()))
        .toList();
  }

  public List<RawPayloadWithRef> rawPayloadsForFetcherWithRef(
      String sourceSystem, String fetcherIdentity) {
    return rawRecords.findBySourceSystemAndFetcherIdentity(sourceSystem, fetcherIdentity).stream()
        .map(r -> new RawPayloadWithRef(r.id(), r.payloadBytes(), r.sourceRecordRef()))
        .toList();
  }

  public List<RawRecordRef> rawRecordRefsForFetcher(String sourceSystem, String fetcherIdentity) {
    return rawRecords
        .findRefsBySourceSystemAndFetcherIdentity(sourceSystem, fetcherIdentity)
        .stream()
        .map(r -> new RawRecordRef(r.getId(), r.getSourceRecordRef(), r.getFetchedAt()))
        .toList();
  }

  public Optional<StoredDigest> latestDigest(
      String sourceSystem, String fetcherIdentity, String sourceRecordRef) {
    return rawRecords
        .findFirstBySourceSystemAndFetcherIdentityAndSourceRecordRefOrderByFetchedAtDesc(
            sourceSystem, fetcherIdentity, sourceRecordRef)
        .map(d -> new StoredDigest(d.getId(), d.getPayloadSha256()));
  }

  public com.goldys.platform.semantic.RecipeEvidence recipeEvidence(UUID id, String endpoint) {
    return rawRecords.recipeEvidence(id, endpoint).orElseThrow();
  }

  public record StoredDigest(UUID id, String sha256) {}

  public record RawPayload(UUID id, byte[] bytes) {}

  public record RawPayloadWithRef(UUID id, byte[] bytes, String sourceRecordRef) {}

  public record RawRecordRef(UUID id, String sourceRecordRef, Instant fetchedAt) {}
}
