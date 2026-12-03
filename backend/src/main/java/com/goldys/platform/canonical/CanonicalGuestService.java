package com.goldys.platform.canonical;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class CanonicalGuestService {
  private final CanonicalGuestRepository repository;
  private final Clock clock;

  @Autowired
  CanonicalGuestService(CanonicalGuestRepository repository) {
    this(repository, Clock.systemUTC());
  }

  CanonicalGuestService(CanonicalGuestRepository repository, Clock clock) {
    this.repository = repository;
    this.clock = clock;
  }

  @Transactional
  void ensure(String guestId, String guestName, UUID rawRecordId) {
    ensure(guestId, guestName, rawRecordId, clock.instant());
  }

  @Transactional
  void ensure(String guestId, String guestName, UUID rawRecordId, Instant now) {
    UUID logicalId = UUID.nameUUIDFromBytes(("guest:" + guestId).getBytes(StandardCharsets.UTF_8));
    Optional<CanonicalGuest> current = repository.lockCurrentGuest(guestId, "OPENTABLE");
    if (current.isPresent()) {
      return;
    }
    repository.save(
        CanonicalGuest.create(
            logicalId,
            "OPENTABLE",
            guestId,
            rawRecordId,
            now,
            now,
            guestName,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null));
  }
}
