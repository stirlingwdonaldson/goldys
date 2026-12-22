package com.goldys.platform.canonical;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface CanonicalGlCodeRepository extends BitemporalRepository<CanonicalGlCode> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "select g from CanonicalGlCode g where g.sourceRecordRef = :ref "
          + "and g.sourceSystem = :source and g.supersededAt is null")
  Optional<CanonicalGlCode> lockCurrentSourceFact(String source, String ref);
}
