package com.goldys.platform.canonical;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class CanonicalSaleItemService {
  private static final Clock CLOCK = Clock.systemUTC();

  private final CanonicalSaleItemRepository repository;
  private final ApplicationEventPublisher publisher;

  CanonicalSaleItemService(
      CanonicalSaleItemRepository repository, ApplicationEventPublisher publisher) {
    this.repository = repository;
    this.publisher = publisher;
  }

  @Transactional
  CanonicalSaleItem record(SaleItemInput input) {
    CanonicalSaleItem saved = recordAt(input, CLOCK.instant());
    publisher.publishEvent(new SaleItemRecorded(input.tradingDate()));
    return saved;
  }

  @Transactional
  boolean recordMissing(SaleItemInput input) {
    lockIdentity(input);
    if (repository.lockCurrentSourceFact(input.sourceSystem(), input.receiptLineId()).isPresent())
      return false;
    recordAt(input, CLOCK.instant());
    publisher.publishEvent(new SaleItemRecorded(input.tradingDate()));
    return true;
  }

  @Transactional
  CanonicalSaleItem recordAt(SaleItemInput input, Instant recordedAt) {
    lockIdentity(input);
    String ref = input.receiptLineId();
    UUID logicalId = UUID.nameUUIDFromBytes(("sale-item:" + ref).getBytes(StandardCharsets.UTF_8));
    Optional<CanonicalSaleItem> current =
        repository.lockCurrentSourceFact(input.sourceSystem(), ref);

    if (current.isPresent()
        && current.get().siteNumber() != null
        && input.siteNumber() != null
        && !current.get().siteNumber().equals(input.siteNumber()))
      throw new IllegalArgumentException(
          "Conflicting site observations for an existing receipt-line identity");

    if ("LIGHTSPEED".equals(input.sourceSystem())) {
      input =
          input.preserveUnobservedMetadata(
              current.map(CanonicalSaleItem::saleNumber).orElse(null),
              current.map(CanonicalSaleItem::staffName).orElse(null),
              current.map(CanonicalSaleItem::siteNumber).orElse(null),
              current.map(CanonicalSaleItem::saleClosedTenMinuteTime).orElse(null));
    }

    if (current.isPresent()) {
      CanonicalSaleItem existing = current.get();
      if (existing.sameFact(input)) {
        return existing;
      }
      // A date correction invalidates the old bucket as well as the incoming one.
      if (!existing.tradingDate().equals(input.tradingDate())) {
        publisher.publishEvent(new SaleItemRecorded(existing.tradingDate()));
      }
      existing.supersede(recordedAt);
      repository.saveAndFlush(existing);
      return repository.save(
          CanonicalSaleItem.create(
              existing.logicalEntityId(),
              input.sourceSystem(),
              ref,
              input.rawRecordId(),
              recordedAt,
              recordedAt,
              input));
    }

    return repository.save(
        CanonicalSaleItem.create(
            logicalId,
            input.sourceSystem(),
            ref,
            input.rawRecordId(),
            recordedAt,
            recordedAt,
            input));
  }

  private void lockIdentity(SaleItemInput input) {
    repository.lockForWrite();
    repository.lockSourceIdentity(input.sourceSystem(), input.receiptLineId());
  }
}
