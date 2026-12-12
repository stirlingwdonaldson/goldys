package com.goldys.platform.canonical;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class CanonicalStockOrderService {
  private static final Clock CLOCK = Clock.systemUTC();

  private final CanonicalStockOrderRepository repository;
  private final InventoryObservationReceiptRepository receipts;

  CanonicalStockOrderService(
      CanonicalStockOrderRepository repository, InventoryObservationReceiptRepository receipts) {
    this.repository = repository;
    this.receipts = receipts;
  }

  @Transactional
  void recordAll(List<StockOrderInput> inputs) {
    Instant recordedAt = CLOCK.instant();
    for (StockOrderInput input : inputs) recordAt(input, recordedAt);
  }

  @Transactional
  Optional<CanonicalStockOrder> recordAt(StockOrderInput input, Instant recordedAt) {
    String ref = "stock-order:" + input.stockOrderId();
    UUID logicalId = UUID.nameUUIDFromBytes(ref.getBytes(StandardCharsets.UTF_8));
    Optional<CanonicalStockOrder> current =
        repository.lockCurrentSourceFact(input.sourceSystem(), ref);

    // Already processed, or a newer raw observation already holds the current version.
    if (!receipts.accept("STOCK_ORDER", input.sourceSystem(), ref, input.rawRecordId(), null))
      return current;

    if (current.isPresent()) {
      CanonicalStockOrder existing = current.get();
      if (existing.sameFact(input)) return current;
      existing.supersede(recordedAt);
      repository.saveAndFlush(existing);
    }
    return Optional.of(
        repository.save(CanonicalStockOrder.create(logicalId, ref, recordedAt, recordedAt, input)));
  }
}
