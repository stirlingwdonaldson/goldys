package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Maintenance facade: snapshot facts and make a guarded, quantity-only versioned correction. */
@Service
public class CanonicalSaleItemRepair {
  private final CanonicalSaleItemRepository repository;
  private final JdbcTemplate jdbc;
  private final jakarta.persistence.EntityManager entities;
  private final ApplicationEventPublisher publisher;

  public CanonicalSaleItemRepair(
      CanonicalSaleItemRepository repository,
      JdbcTemplate jdbc,
      ApplicationEventPublisher publisher,
      jakarta.persistence.EntityManager entities) {
    this.repository = repository;
    this.jdbc = jdbc;
    this.publisher = publisher;
    this.entities = entities;
  }

  @Transactional(readOnly = true)
  public List<Snapshot> snapshot(String source, LocalDate day, Collection<String> refs) {
    // A nullable day OR makes generic plans scan every source row instead of using exact keys.
    var matches =
        day == null
            ? repository.repairSnapshotByRefs(source, refs)
            : repository.repairSnapshot(source, day, refs);
    return matches.stream()
        .map(
            s ->
                new Snapshot(
                    s.id(),
                    s.repairInput(),
                    s.validFrom(),
                    s.validTo(),
                    s.saleClosedTime(),
                    s.logicalEntityId(),
                    s.recordedAt()))
        .toList();
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void lockForRepair() {
    // Block SELECT FOR UPDATE too, so row-lock holders cannot deadlock the subsequent writes.
    jdbc.execute("SET LOCAL lock_timeout = '10s'");
    jdbc.execute("LOCK TABLE canonical_sale_item IN EXCLUSIVE MODE");
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void correctQuantity(
      String source,
      String ref,
      UUID expectedVersion,
      BigDecimal expectedQuantity,
      BigDecimal quantity,
      UUID rawId) {
    CanonicalSaleItem previous = repository.lockCurrentSourceFact(source, ref).orElseThrow();
    if (!previous.id().equals(expectedVersion)
        || previous.quantitySold().compareTo(expectedQuantity) != 0)
      throw new IllegalStateException("Quantity correction no longer matches the reviewed version");
    Instant now = Instant.now();
    CanonicalSaleItem successor = new CanonicalSaleItem(previous, quantity, rawId, now);
    previous.supersede(now);
    repository.saveAndFlush(previous);
    repository.save(successor);
    publisher.publishEvent(new SaleItemRecorded(previous.tradingDate()));
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void correctFinancials(
      Snapshot expected, BigDecimal quantity, BigDecimal amount, BigDecimal tax, UUID rawId) {
    repository.lockForWrite();
    repository.lockSourceIdentity(expected.fact().sourceSystem(), expected.fact().receiptLineId());
    CanonicalSaleItem previous =
        repository
            .lockCurrentSourceFact(expected.fact().sourceSystem(), expected.fact().receiptLineId())
            .orElseThrow();
    Snapshot actual =
        new Snapshot(
            previous.id(),
            previous.repairInput(),
            previous.validFrom(),
            previous.validTo(),
            previous.saleClosedTime(),
            previous.logicalEntityId(),
            previous.recordedAt());
    if (!actual.equals(expected))
      throw new IllegalStateException(
          "Financial correction no longer matches the reviewed full version");
    Instant now = Instant.now();
    CanonicalSaleItem successor =
        new CanonicalSaleItem(previous, quantity, amount, tax, rawId, now);
    previous.supersede(now);
    repository.saveAndFlush(previous);
    repository.save(successor);
    publisher.publishEvent(new SaleItemRecorded(previous.tradingDate()));
  }

  /** Read actual persisted precision/scale before a commit receipt freezes exact snapshots. */
  @Transactional(propagation = Propagation.MANDATORY)
  public List<Snapshot> persistedSnapshot(String source, Collection<String> refs) {
    entities.flush();
    entities.clear();
    return snapshot(source, null, refs);
  }

  /** Exact history lookup retains both time axes, including closed versions. */
  @Transactional(readOnly = true)
  public Version version(UUID id) {
    var row =
        repository
            .findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Unknown sale-item version"));
    return new Version(snapshotOf(row), row.supersededAt());
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void lockCompensation(UUID receiptId, List<Snapshot> targets) {
    repository.lockForWrite();
    jdbc.queryForObject(
        "select count(*) from pg_advisory_xact_lock(hashtextextended(?,0))",
        Long.class,
        "lightspeed-compensation:" + receiptId);
    targets.stream()
        .sorted(java.util.Comparator.comparing(s -> s.fact().receiptLineId()))
        .forEach(
            s -> repository.lockSourceIdentity(s.fact().sourceSystem(), s.fact().receiptLineId()));
  }

  /**
   * Administrative retraction of an exact recovery version, never source deletion or zero sales.
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public void withdrawRecovered(Snapshot expected, Instant at) {
    var previous = lockedExpected(expected);
    previous.supersede(at);
    repository.saveAndFlush(previous);
    publisher.publishEvent(new SaleItemRecorded(previous.tradingDate()));
  }

  /** Restore a reviewed pre-version by copying all its fields into a new system-time version. */
  @Transactional(propagation = Propagation.MANDATORY)
  public void reverseFinancials(Snapshot expected, Snapshot before, UUID intentRawId, Instant at) {
    var previous = lockedExpected(expected);
    var old = repository.findById(before.versionId()).orElseThrow();
    if (!snapshotOf(old).equals(before)
        || old.supersededAt() == null
        || !old.logicalEntityId().equals(previous.logicalEntityId())
        || !old.sourceSystem().equals(previous.sourceSystem())
        || !old.sourceRecordRef().equals(previous.sourceRecordRef()))
      throw new IllegalArgumentException("Reviewed financial pre-version changed");
    var successor =
        new CanonicalSaleItem(
            old, old.quantitySold(), old.amount(), old.totalTax(), intentRawId, at);
    previous.supersede(at);
    repository.saveAndFlush(previous);
    repository.saveAndFlush(successor);
    publisher.publishEvent(new SaleItemRecorded(previous.tradingDate()));
  }

  @Transactional(readOnly = true)
  public List<Version> history(String source, String ref) {
    var versions =
        repository.compensationHistory(
            source, ref, org.springframework.data.domain.PageRequest.of(0, 65));
    if (versions.size() > 64)
      throw new IllegalArgumentException("Sale-item history exceeds compensation bound");
    return versions.stream()
        .sorted(java.util.Comparator.comparing(CanonicalSaleItem::id))
        .map(row -> new Version(snapshotOf(row), row.supersededAt()))
        .toList();
  }

  private CanonicalSaleItem lockedExpected(Snapshot expected) {
    repository.lockForWrite();
    repository.lockSourceIdentity(expected.fact().sourceSystem(), expected.fact().receiptLineId());
    var current =
        repository
            .lockCurrentSourceFact(expected.fact().sourceSystem(), expected.fact().receiptLineId())
            .orElseThrow(
                () -> new IllegalArgumentException("Recovered current version no longer exists"));
    if (!snapshotOf(current).equals(expected))
      throw new IllegalArgumentException("Recovered version changed; compensation held");
    return current;
  }

  private static Snapshot snapshotOf(CanonicalSaleItem row) {
    return new Snapshot(
        row.id(),
        row.repairInput(),
        row.validFrom(),
        row.validTo(),
        row.saleClosedTime(),
        row.logicalEntityId(),
        row.recordedAt());
  }

  public record Version(Snapshot snapshot, Instant supersededAt) {}

  public record Snapshot(
      UUID versionId,
      SaleItemInput fact,
      Instant validFrom,
      Instant validTo,
      java.time.LocalTime saleClosedTime,
      UUID logicalEntityId,
      Instant recordedAt) {}
}
