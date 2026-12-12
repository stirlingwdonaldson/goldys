package com.goldys.platform.canonical;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface CanonicalStockOrderRepository extends BitemporalRepository<CanonicalStockOrder> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "select o from CanonicalStockOrder o where o.sourceRecordRef = :ref "
          + "and o.sourceSystem = :source and o.supersededAt is null")
  Optional<CanonicalStockOrder> lockCurrentSourceFact(String source, String ref);
}
