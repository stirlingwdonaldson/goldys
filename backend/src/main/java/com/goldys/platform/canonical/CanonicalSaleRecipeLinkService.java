package com.goldys.platform.canonical;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class CanonicalSaleRecipeLinkService {
  private static final Clock CLOCK = Clock.systemUTC();

  private final CanonicalSaleRecipeLinkRepository repository;
  private final ApplicationEventPublisher publisher;

  CanonicalSaleRecipeLinkService(
      CanonicalSaleRecipeLinkRepository repository, ApplicationEventPublisher publisher) {
    this.repository = repository;
    this.publisher = publisher;
  }

  @Transactional
  CanonicalSaleRecipeLink record(SaleRecipeLinkInput input) {
    CanonicalSaleRecipeLink saved = recordAt(input, CLOCK.instant());
    publisher.publishEvent(new SaleRecipeLinkRecorded(input.recipeId()));
    return saved;
  }

  @Transactional
  void recordAll(List<SaleRecipeLinkInput> inputs) {
    for (SaleRecipeLinkInput input : inputs) {
      recordAt(input, CLOCK.instant());
    }
    if (!inputs.isEmpty()) {
      publisher.publishEvent(new SaleRecipeLinkRecorded(inputs.get(0).recipeId()));
    }
  }

  @Transactional
  CanonicalSaleRecipeLink recordAt(SaleRecipeLinkInput input, Instant recordedAt) {
    String ref = "sale-recipe-link:" + input.saleItemRecipeId();
    UUID logicalId = logicalIdFor(input.saleItemRecipeId());
    Optional<CanonicalSaleRecipeLink> current =
        repository.lockCurrentSaleRecipeLink(ref, input.sourceSystem());

    Integer carriedProductId = input.lightspeedProductId();
    if (current.isPresent()) {
      CanonicalSaleRecipeLink existing = current.get();
      if (existing.sameFact(input)) {
        return existing;
      }
      if (carriedProductId == null) {
        carriedProductId = existing.lightspeedProductId();
      }
      existing.supersede(recordedAt);
      repository.saveAndFlush(existing);
    }

    return repository.save(
        CanonicalSaleRecipeLink.create(
            logicalId,
            input.sourceSystem(),
            ref,
            input.rawRecordId(),
            recordedAt,
            recordedAt,
            input.saleItemRecipeId(),
            input.saleItemStockCode(),
            input.saleItemStockDescription(),
            input.recipeId(),
            input.recipeName(),
            input.recipeFolderName(),
            input.isRecipeActive(),
            carriedProductId));
  }

  @Transactional
  void setProductId(int saleItemRecipeId, Integer productId) {
    Optional<CanonicalSaleRecipeLink> current =
        repository.lockCurrentBySaleItemRecipeId(saleItemRecipeId);
    if (current.isEmpty()) {
      return;
    }
    CanonicalSaleRecipeLink existing = current.get();
    if (Objects.equals(existing.lightspeedProductId(), productId)) {
      return;
    }

    Instant now = CLOCK.instant();
    existing.supersede(now);
    repository.saveAndFlush(existing);

    repository.save(
        CanonicalSaleRecipeLink.create(
            existing.logicalEntityId(),
            existing.sourceSystem(),
            existing.sourceRecordRef(),
            existing.rawRecordId(),
            now,
            now,
            existing.saleItemRecipeId(),
            existing.saleItemStockCode(),
            existing.saleItemStockDescription(),
            existing.recipeId(),
            existing.recipeName(),
            existing.recipeFolderName(),
            existing.isRecipeActive(),
            productId));
    publisher.publishEvent(new SaleRecipeLinkRecorded(existing.recipeId()));
  }

  private static UUID logicalIdFor(int saleItemRecipeId) {
    return UUID.nameUUIDFromBytes(
        ("sale-recipe-link:" + saleItemRecipeId).getBytes(StandardCharsets.UTF_8));
  }
}
