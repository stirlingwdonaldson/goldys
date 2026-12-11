package com.goldys.platform.canonical;

import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface CanonicalPaymentRepository extends BitemporalRepository<CanonicalPayment> {
  String FIRST_OBSERVED =
      """
      (select least(r.fetched_at,
         (select min(same.fetched_at) from raw_record same
           where same.source_system = r.source_system
             and same.fetcher_identity = 'lightspeed-payments'
             and same.payload_sha256 = r.payload_sha256),
         (select min(original.fetched_at) from ingestion_payment_resolution res
           join raw_record correction on correction.id = res.correction_raw_record_id
           join raw_record original on original.payload_sha256 = res.payload_sha256
            and original.source_system = r.source_system
            and original.fetcher_identity = 'lightspeed-payments'
           where correction.payload_sha256 = r.payload_sha256))
       from raw_record r where r.id = """;

  @Query(
      value =
          "select coalesce("
              + FIRST_OBSERVED
              + ":currentRaw) > "
              + FIRST_OBSERVED
              + ":evidenceRaw), false)",
      nativeQuery = true)
  boolean observedAfter(UUID currentRaw, UUID evidenceRaw);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "select p from CanonicalPayment p where p.sourceRecordRef = :ref "
          + "and p.sourceSystem = :source and p.supersededAt is null")
  Optional<CanonicalPayment> lockCurrentPayment(String ref, String source);

  @Query("select p from CanonicalPayment p where p.supersededAt is null")
  List<CanonicalPayment> findAllCurrent();

  @Query(
      "select p from CanonicalPayment p where p.supersededAt is null and p.tradingDate in :dates")
  List<CanonicalPayment> findCurrentByTradingDateIn(Collection<LocalDate> dates);

  @Query(
      "select p from CanonicalPayment p where p.supersededAt is null "
          + "and p.tradingDate >= :from and p.tradingDate <= :to")
  List<CanonicalPayment> findCurrentByTradingDateBetween(LocalDate from, LocalDate to);

  @Query(
      """
      select p from CanonicalPayment p
      where p.supersededAt is null
        and p.tradingDate >= :from and p.tradingDate <= :to
        and (:paymentType is null or p.paymentTypeName = :paymentType)
        and (:saleNumber is null or p.saleNumber = :saleNumber)
      order by p.tradingDate desc, p.paymentTypeName asc, p.saleNumber asc
      """)
  Page<CanonicalPayment> findCurrent(
      LocalDate from, LocalDate to, String paymentType, String saleNumber, Pageable pageable);
}
