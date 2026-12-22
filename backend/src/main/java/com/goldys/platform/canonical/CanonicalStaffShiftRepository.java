package com.goldys.platform.canonical;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.Query;

interface CanonicalStaffShiftRepository extends BitemporalRepository<CanonicalStaffShift> {
  @Query(
      "select s from CanonicalStaffShift s where s.sourceSystem = :source and s.supersededAt is null "
          + "and ((s.shiftDate between :from and :to) or s.sourceRecordRef in :refs)")
  List<CanonicalStaffShift> findCurrentScope(
      String source, LocalDate from, LocalDate to, Collection<String> refs);

  boolean existsBySourceSystem(String sourceSystem);
}
