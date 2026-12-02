package com.goldys.platform.ingestion;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;

/** Read-only access to the raw ingestion ledger, for backfill/replay. */
@Service
public class RawLedgerQuery {
  private final RawRecordRepository rawRecords;

  public RawLedgerQuery(RawRecordRepository rawRecords) {
    this.rawRecords = rawRecords;
  }

  public List<RawPayload> rawPayloadsForSource(String sourceSystem) {
    return rawRecords.findBySourceSystem(sourceSystem).stream()
        .map(r -> new RawPayload(r.id(), r.payloadBytes()))
        .toList();
  }

  /** Stored payloads of one source and content type (e.g. CTB invoice PDFs), for replay. */
  public List<RawPayload> rawPayloadsForSource(String sourceSystem, String contentType) {
    return rawRecords.findBySourceSystemAndContentType(sourceSystem, contentType).stream()
        .map(r -> new RawPayload(r.id(), r.payloadBytes()))
        .toList();
  }

  /** Raw-record ids of one fetcher identity (dataset key), for replay/backfill. */
  public List<UUID> rawRecordIdsForFetcher(String fetcherIdentity) {
    return rawRecords.findIdsByFetcherIdentity(fetcherIdentity);
  }

  /** The stored bytes of one raw record (a defensive copy), for replay. */
  public byte[] payloadBytes(UUID id) {
    return rawRecords.findById(id).map(RawRecord::payloadBytes).orElse(null);
  }

  /**
   * One bounded retained CSV selection, with metadata validation before bytes leave this facade.
   */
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

  /** Bounded recovery must validate the source and content type before invoking a parser. */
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

  /** Exact, bounded recovery evidence; arbitrary ledger rows are never recovery authority. */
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

  /** Validated retained Tanda page; the connector binds this metadata into its capture receipt. */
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

  /** Capture metadata for a just-stored response; payload contents are not exposed here. */
  public RawRecordRef rawRecordRef(UUID id) {
    return rawRecords
        .findById(id)
        .map(r -> new RawRecordRef(r.id(), r.sourceRecordRef(), r.fetchedAt()))
        .orElseThrow(() -> new IllegalArgumentException("Raw response was not stored"));
  }

  /** Stored payloads of one source and fetcher identity (e.g. the batched recipe-cost page). */
  public List<RawPayload> rawPayloadsForFetcher(String sourceSystem, String fetcherIdentity) {
    return rawRecords.findBySourceSystemAndFetcherIdentity(sourceSystem, fetcherIdentity).stream()
        .map(r -> new RawPayload(r.id(), r.payloadBytes()))
        .toList();
  }

  /**
   * Stored payloads of one source and fetcher identity, with each record's {@code
   * source_record_ref} (e.g. {@code "recipe:617"} for the per-recipe ingredient payloads), for
   * replay that must key on the record's identity rather than bytes alone.
   */
  public List<RawPayloadWithRef> rawPayloadsForFetcherWithRef(
      String sourceSystem, String fetcherIdentity) {
    return rawRecords.findBySourceSystemAndFetcherIdentity(sourceSystem, fetcherIdentity).stream()
        .map(r -> new RawPayloadWithRef(r.id(), r.payloadBytes(), r.sourceRecordRef()))
        .toList();
  }

  /**
   * Lightweight references (id, source-record ref, fetch time) of one source and fetcher identity,
   * ascending by {@code fetched_at} then id, without loading any {@code payload_bytes}. Used by the
   * source-product-sale-fact replay to stream bytes one record at a time.
   */
  public List<RawRecordRef> rawRecordRefsForFetcher(String sourceSystem, String fetcherIdentity) {
    return rawRecords
        .findRefsBySourceSystemAndFetcherIdentity(sourceSystem, fetcherIdentity)
        .stream()
        .map(r -> new RawRecordRef(r.getId(), r.getSourceRecordRef(), r.getFetchedAt()))
        .toList();
  }

  /**
   * The latest stored payload's id and SHA-256 for one dataset window ({@code source_record_ref}),
   * without loading its bytes; empty when that window was never stored. Lets a connector skip
   * re-storing a byte-identical response.
   */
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

  /** A stored raw payload's id and lowercase hex SHA-256. */
  public record StoredDigest(UUID id, String sha256) {}

  /** A stored raw payload: its record id and a defensive copy of its bytes. */
  public record RawPayload(UUID id, byte[] bytes) {}

  /** A stored raw payload plus its source-record reference. */
  public record RawPayloadWithRef(UUID id, byte[] bytes, String sourceRecordRef) {}

  /**
   * A lightweight raw-record reference: id, source-record ref and fetch time, without its bytes.
   */
  public record RawRecordRef(UUID id, String sourceRecordRef, Instant fetchedAt) {}
}
