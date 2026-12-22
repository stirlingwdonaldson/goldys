package com.goldys.platform.canonical;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Collection;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GlCodeIngest {
  private static final String SOURCE = "CTB";

  private static final Clock CLOCK = Clock.systemUTC();

  private final CanonicalGlCodeRepository repository;

  GlCodeIngest(CanonicalGlCodeRepository repository) {
    this.repository = repository;
  }

  @Transactional
  public void recordAll(Collection<GlCodeInput> inputs) {
    Instant now = CLOCK.instant();
    for (GlCodeInput input : inputs) record(input, now);
  }

  private void record(GlCodeInput input, Instant recordedAt) {
    String ref = input.sourceRecordRef();
    var current = repository.lockCurrentSourceFact(SOURCE, ref);
    if (current.isPresent()) {
      if (current.get().glCode().equals(input.glCode())) return;
      current.get().supersede(recordedAt);
      repository.saveAndFlush(current.get());
    }
    UUID logicalId =
        UUID.nameUUIDFromBytes(("gl-code:" + SOURCE + ":" + ref).getBytes(StandardCharsets.UTF_8));
    repository.save(
        new CanonicalGlCode(logicalId, SOURCE, ref, input.rawRecordId(), recordedAt, input));
  }
}
