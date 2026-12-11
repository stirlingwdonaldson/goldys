package com.goldys.platform.canonical;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class CanonicalDailySalesService {
  private static final Clock CLOCK = Clock.systemUTC();

  private final CanonicalDailySalesRepository repository;
  private final ApplicationEventPublisher publisher;
  private final DailySalesWriteLock writeLock;

  CanonicalDailySalesService(
      CanonicalDailySalesRepository repository,
      ApplicationEventPublisher publisher,
      DailySalesWriteLock writeLock) {
    this.repository = repository;
    this.publisher = publisher;
    this.writeLock = writeLock;
  }

  @Transactional
  CanonicalDailySales record(DailySalesInput input) {
    writeLock.acquire();
    CanonicalDailySales saved = recordAt(input, CLOCK.instant());
    publisher.publishEvent(new DailySalesRecorded(input.tradingDate()));
    return saved;
  }

  @Transactional
  CanonicalDailySales recordAt(DailySalesInput input, Instant recordedAt) {
    writeLock.acquire();
    UUID logicalId = logicalIdFor(input.tradingDate());
    String ref = input.tradingDate().toString();
    Optional<CanonicalDailySales> current =
        repository.lockCurrentDailySale(input.tradingDate(), input.sourceSystem());

    if (current.isPresent()) {
      CanonicalDailySales existing = current.get();
      if (existing.sameFact(input)) {
        return existing;
      }
      existing.supersede(recordedAt);
      repository.saveAndFlush(existing);
    }

    return repository.save(
        CanonicalDailySales.create(
            logicalId,
            input.sourceSystem(),
            ref,
            input.rawRecordId(),
            recordedAt,
            recordedAt,
            input.tradingDate(),
            input.totalSales(),
            input.gstTotal(),
            input.netTotal()));
  }

  @Transactional
  void retract(UUID expectedVersion, LocalDate tradingDate, String sourceSystem, Instant at) {
    writeLock.acquire();
    CanonicalDailySales current =
        repository
            .lockCurrentDailySale(tradingDate, sourceSystem)
            .filter(fact -> fact.id().equals(expectedVersion))
            .orElseThrow(
                () ->
                    new IllegalStateException(
                        "Daily-sales retraction no longer matches the reviewed version"));
    current.supersede(at);
    repository.saveAndFlush(current);
    publisher.publishEvent(new DailySalesRecorded(tradingDate));
  }

  private static UUID logicalIdFor(LocalDate date) {
    return UUID.nameUUIDFromBytes(("daily-sales:" + date).getBytes(StandardCharsets.UTF_8));
  }
}
