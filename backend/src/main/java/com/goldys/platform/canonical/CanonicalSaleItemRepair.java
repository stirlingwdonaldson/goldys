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

  @Transactional(readOnly = true)
  public List<SplitTenderLine> splitTenderLines() {
    return jdbc.query(
        SPLIT_TENDER_LINES,
        (rs, n) ->
            new SplitTenderLine(
                rs.getString(1),
                rs.getObject(2, UUID.class),
                rs.getString(3),
                rs.getObject(4, LocalDate.class),
                rs.getInt(5),
                rs.getObject(6, UUID.class)));
  }

  public static boolean dividesExactly(Snapshot snapshot, int divisor) {
    return CanonicalSaleItem.dividesExactly(snapshot.fact(), divisor);
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void divideSplitTenderMeasures(Snapshot expected, int divisor, UUID rawId) {
    if (divisor < 2) throw new IllegalArgumentException("Split-tender divisor must be at least 2");
    CanonicalSaleItem previous = lockedExpected(expected);
    Instant now = Instant.now();
    CanonicalSaleItem successor = CanonicalSaleItem.dividedMeasures(previous, divisor, rawId, now);
    previous.supersede(now);
    repository.saveAndFlush(previous);
    repository.save(successor);
    publisher.publishEvent(new SaleItemRecorded(previous.tradingDate()));
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public List<Snapshot> persistedSnapshot(String source, Collection<String> refs) {
    entities.flush();
    entities.clear();
    return snapshot(source, null, refs);
  }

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

  @Transactional(propagation = Propagation.MANDATORY)
  public void withdrawRecovered(Snapshot expected, Instant at) {
    var previous = lockedExpected(expected);
    previous.supersede(at);
    repository.saveAndFlush(previous);
    publisher.publishEvent(new SaleItemRecorded(previous.tradingDate()));
  }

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

  public record SplitTenderLine(
      String receiptLineId,
      UUID versionId,
      String saleNumber,
      LocalDate tradingDate,
      int divisor,
      UUID sourceRawId) {}

  private static final String SPLIT_TENDER_LINES =
      """
      with sales as (
        select sale_number, sum(amount) as amount
        from canonical_sale_item
        where superseded_at is null and source_system = 'LIGHTSPEED' and sale_number is not null
        group by sale_number
      ), paid as (
        select sale_number, sum(amount) as amount, sum(payment_count) as payments
        from canonical_payment
        where superseded_at is null and source_system = 'LIGHTSPEED'
        group by sale_number
      ), multiplied as (
        select sales.sale_number, paid.payments::int as divisor
        from sales join paid on paid.sale_number = sales.sale_number
        where paid.amount > 0
          and paid.payments >= 2
          and sales.amount = paid.amount * paid.payments
      ), lines as (
        select item.source_record_ref, item.id, item.sale_number, item.trading_date,
               multiplied.divisor, item.raw_record_id, item.quantity_sold, item.amount,
               item.total_tax, item.sold_price_inc_tax, item.cost_inc_tax
        from canonical_sale_item item
        join multiplied on multiplied.sale_number = item.sale_number
        where item.superseded_at is null and item.source_system = 'LIGHTSPEED'
      ), joined_sources as (
        select raw.id
        from raw_record raw
        where raw.id in (select raw_record_id from lines)
          and (position(convert_to('Saleline Payments Sale Number', 'UTF8')
                        in substring(raw.payload_bytes from 1 for 65536)) > 0
               or position(convert_to('Payment Data ', 'UTF8')
                           in substring(raw.payload_bytes from 1 for 65536)) > 0)
      ), eligible as (
        select sale_number from lines
        group by sale_number
        having bool_and(raw_record_id in (select id from joined_sources)
                        and quantity_sold is not null and amount is not null
                        and mod(quantity_sold * 1000000, divisor) = 0
                        and mod(amount * 100, divisor) = 0
                        and mod(coalesce(total_tax, 0) * 1000000, divisor) = 0
                        and sold_price_inc_tax is not null
                        and sold_price_inc_tax * divisor = amount
                        and mod(coalesce(cost_inc_tax, 0) * 1000000, divisor) = 0)
      )
      select source_record_ref, id, sale_number, trading_date, divisor, raw_record_id
      from lines
      where sale_number in (select sale_number from eligible)
      order by sale_number, source_record_ref
      """;

  public record Snapshot(
      UUID versionId,
      SaleItemInput fact,
      Instant validFrom,
      Instant validTo,
      java.time.LocalTime saleClosedTime,
      UUID logicalEntityId,
      Instant recordedAt) {}
}
