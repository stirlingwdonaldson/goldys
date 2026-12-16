package com.goldys.platform.canonical;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CanonicalPlatformFigureIngest {
  private static final Clock CLOCK = Clock.systemUTC();

  private final CanonicalPlatformFigureRepository repository;

  CanonicalPlatformFigureIngest(CanonicalPlatformFigureRepository repository) {
    this.repository = repository;
  }

  @Transactional
  public void recordAll(List<PlatformFigureInput> inputs) {
    Instant recordedAt = CLOCK.instant();
    for (PlatformFigureInput input : inputs) record(input, recordedAt);
  }

  private void record(PlatformFigureInput input, Instant recordedAt) {
    String ref = input.sourceRecordRef();
    var current = repository.lockCurrentSourceFact(input.sourceSystem(), ref);
    if (current.isPresent()) {
      CanonicalPlatformFigure existing = current.get();
      if (existing.sameFact(input) || !input.capturedAt().isAfter(existing.capturedAt())) return;
      existing.supersede(recordedAt);
      repository.saveAndFlush(existing);
    }
    UUID logicalId =
        UUID.nameUUIDFromBytes((input.sourceSystem() + "|" + ref).getBytes(StandardCharsets.UTF_8));
    repository.save(CanonicalPlatformFigure.create(logicalId, recordedAt, input));
  }
}
