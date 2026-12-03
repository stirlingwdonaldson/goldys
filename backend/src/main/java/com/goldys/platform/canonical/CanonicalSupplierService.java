package com.goldys.platform.canonical;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class CanonicalSupplierService {
  private static final Clock CLOCK = Clock.systemUTC();

  private final CanonicalSupplierRepository repository;

  CanonicalSupplierService(CanonicalSupplierRepository repository) {
    this.repository = repository;
  }

  @Transactional
  SupplierIdentity record(SupplierInput input) {
    return recordAt(input, CLOCK.instant());
  }

  @Transactional
  SupplierIdentity recordAt(SupplierInput input, Instant recordedAt) {
    String sourceRef = sourceRefFor(input);
    UUID logicalId = logicalIdFor(input.sourceSystem(), sourceRef);
    Optional<CanonicalSupplier> current =
        repository.lockCurrentSourceFact(input.sourceSystem(), sourceRef);

    if (current.isPresent()) {
      CanonicalSupplier existing = current.get();
      if (existing.sameFact(input)) {
        return new SupplierIdentity(existing.logicalEntityId(), sourceRef);
      }
      existing.supersede(recordedAt);
      repository.saveAndFlush(existing);
    }

    repository.save(
        CanonicalSupplier.create(
            logicalId,
            input.sourceSystem(),
            sourceRef,
            input.rawRecordId(),
            recordedAt,
            recordedAt,
            input.supplierCode(),
            input.supplierName()));
    return new SupplierIdentity(logicalId, sourceRef);
  }

  static String sourceRefFor(SupplierInput input) {
    String code = input.supplierCode();
    if (code != null && !code.isBlank()) {
      return code.trim();
    }
    String name = input.supplierName();
    String normalized =
        name == null ? "" : name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", " ").trim();
    return "name:" + normalized;
  }

  private static UUID logicalIdFor(String sourceSystem, String sourceRef) {
    return UUID.nameUUIDFromBytes(
        ("supplier:" + sourceSystem + ":" + sourceRef).getBytes(StandardCharsets.UTF_8));
  }
}
