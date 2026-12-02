package com.goldys.platform.canonical;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface CanonicalLabourEntryRepository extends BitemporalRepository<CanonicalLabourEntry> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "select e from CanonicalLabourEntry e where e.sourceRecordRef = :ref "
          + "and e.sourceSystem = :source and e.supersededAt is null")
  Optional<CanonicalLabourEntry> lockCurrentSourceFact(String source, String ref);

  @Query(
      "select e from CanonicalLabourEntry e where e.sourceSystem='TANDA' and e.supersededAt is null "
          + "and ((e.labourDate between :from and :to) or e.sourceRecordRef in :refs)")
  List<CanonicalLabourEntry> findCurrentTandaScope(
      java.time.LocalDate from,
      java.time.LocalDate to,
      java.util.Collection<String> refs,
      org.springframework.data.domain.Pageable limit);

  @Query(
      "select distinct e.department, e.nativeTeamId, e.teamUpdatedAt from CanonicalLabourEntry e "
          + "where e.sourceSystem='TANDA' and e.supersededAt is null "
          + "and (e.department in :labels or e.nativeTeamId in :teamIds)")
  List<Object[]> findCurrentTandaTeamEvidence(
      java.util.Collection<String> labels,
      java.util.Collection<String> teamIds,
      org.springframework.data.domain.Pageable limit);

  @Query(
      "select e from CanonicalLabourEntry e where e.supersededAt is null and e.labourDate in :dates")
  List<CanonicalLabourEntry> findCurrentForDates(
      java.util.Collection<java.time.LocalDate> dates,
      org.springframework.data.domain.Pageable limit);

  @Query(
      "select distinct e.labourDate from CanonicalLabourEntry e where e.supersededAt is null "
          + "order by e.labourDate")
  List<java.time.LocalDate> findCurrentDates(org.springframework.data.domain.Pageable limit);

  @Query(
      "select distinct e.labourDate from CanonicalLabourEntry e where e.supersededAt is null "
          + "and e.labourDate > :after order by e.labourDate")
  List<java.time.LocalDate> findCurrentDatesAfter(
      java.time.LocalDate after, org.springframework.data.domain.Pageable limit);

  @Query("select e from CanonicalLabourEntry e where e.supersededAt is null")
  List<CanonicalLabourEntry> findAllCurrent();
}
