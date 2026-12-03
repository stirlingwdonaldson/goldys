package com.goldys.platform.canonical;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class CanonicalProductService {
  private static final Clock CLOCK = Clock.systemUTC();

  private final CanonicalProductRepository repository;
  private final ApplicationEventPublisher publisher;

  CanonicalProductService(
      CanonicalProductRepository repository, ApplicationEventPublisher publisher) {
    this.repository = repository;
    this.publisher = publisher;
  }

  @Transactional
  void recordAll(List<ProductInput> inputs) {
    for (ProductInput input : inputs) {
      recordAt(input, CLOCK.instant());
    }
    if (!inputs.isEmpty()) {
      publisher.publishEvent(new ProductRecorded(inputs.get(0).productId()));
    }
  }

  @Transactional
  void closeAbsent(Set<Integer> presentProductIds) {
    List<CanonicalProduct> current = repository.lockAllCurrent();
    CanonicalProduct firstSuperseded = null;
    for (CanonicalProduct product : current) {
      if (!presentProductIds.contains(product.productId())) {
        product.supersede(CLOCK.instant());
        repository.saveAndFlush(product);
        if (firstSuperseded == null) {
          firstSuperseded = product;
        }
      }
    }
    if (firstSuperseded != null) {
      publisher.publishEvent(new ProductRecorded(firstSuperseded.productId()));
    }
  }

  @Transactional
  CanonicalProduct recordAt(ProductInput input, Instant recordedAt) {
    UUID logicalId = logicalIdFor(input.productId());
    String ref = "lightspeed-product:" + input.productId();
    Optional<CanonicalProduct> current = repository.lockCurrentProduct(ref, input.sourceSystem());

    if (current.isPresent()) {
      CanonicalProduct existing = current.get();
      if (existing.sameFact(input)) {
        return existing;
      }
      existing.supersede(recordedAt);
      repository.saveAndFlush(existing);
    }

    return repository.save(
        CanonicalProduct.create(
            logicalId,
            input.sourceSystem(),
            ref,
            input.rawRecordId(),
            recordedAt,
            recordedAt,
            input.productId(),
            input.productName(),
            input.category(),
            input.sellPriceIncTax(),
            input.isModifier(),
            input.reportingGroup()));
  }

  private static UUID logicalIdFor(int productId) {
    return UUID.nameUUIDFromBytes(
        ("lightspeed-product:" + productId).getBytes(StandardCharsets.UTF_8));
  }
}
