package com.goldys.platform.canonical;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface CanonicalSaleItemRepository extends BitemporalRepository<CanonicalSaleItem> {
  // Take the table lock first so a bounded repair cannot deadlock with an identity-lock holder.
  @org.springframework.data.jpa.repository.Modifying
  @Query(value = "LOCK TABLE canonical_sale_item IN ROW EXCLUSIVE MODE", nativeQuery = true)
  void lockForWrite();

  @Query(
      value =
          "select count(*) from pg_advisory_xact_lock(hashtextextended('sale-item:' || :source || ':' || :ref, 0))",
      nativeQuery = true)
  long lockSourceIdentity(String source, String ref);

  @Query(
      "select s from CanonicalSaleItem s where s.sourceSystem = :source and s.supersededAt is null "
          + "and (s.tradingDate = :day or s.sourceRecordRef in :refs)")
  List<CanonicalSaleItem> repairSnapshot(String source, LocalDate day, Collection<String> refs);

  @Query(
      "select s from CanonicalSaleItem s where s.sourceSystem = :source "
          + "and s.supersededAt is null and s.sourceRecordRef in :refs")
  List<CanonicalSaleItem> repairSnapshotByRefs(String source, Collection<String> refs);

  List<CanonicalSaleItem> findAllBySourceSystemAndSourceRecordRefOrderByRecordedAt(
      String sourceSystem, String sourceRecordRef);

  @Query(
      "select s from CanonicalSaleItem s where s.sourceSystem = :source "
          + "and s.sourceRecordRef = :ref order by s.id")
  List<CanonicalSaleItem> compensationHistory(String source, String ref, Pageable limit);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "select s from CanonicalSaleItem s where s.sourceSystem = :source "
          + "and s.sourceRecordRef = :sourceRef and s.supersededAt is null")
  Optional<CanonicalSaleItem> lockCurrentSourceFact(String source, String sourceRef);

  @Query(
      "select s.sourceRecordRef from CanonicalSaleItem s where s.sourceSystem = :source "
          + "and s.sourceRecordRef in :refs and s.supersededAt is null")
  List<String> currentSourceRefs(String source, Collection<String> refs);

  @Query("select s from CanonicalSaleItem s where s.supersededAt is null")
  List<CanonicalSaleItem> findAllCurrent();

  @Query(
      "select new com.goldys.platform.canonical.SaleItemPriceSource("
          + "s.itemName,s.soldPriceIncTax,s.costIncTax,s.tradingDate,s.rawRecordId,s.sourceRecordRef) "
          + "from CanonicalSaleItem s where s.supersededAt is null")
  List<SaleItemPriceSource> findCurrentPriceInputs();

  /**
   * The distinct (name, category) pairs across current sale items, without materialising the full
   * entity list. The categorisation feature text only needs these two fields per product, and the
   * sale-item table is far too large to load in full; pushing the {@code distinct} into the
   * database keeps the JVM working set to the distinct pairs rather than every line ever sold.
   */
  @Query(
      "select distinct s.itemName, s.categoryName from CanonicalSaleItem s "
          + "where s.supersededAt is null order by s.itemName, s.categoryName")
  List<Object[]> findDistinctCurrentIdentities();

  @Query(
      "select s from CanonicalSaleItem s where s.supersededAt is null and s.tradingDate in :dates")
  List<CanonicalSaleItem> findCurrentByTradingDateIn(Collection<LocalDate> dates);

  @Query(
      "select s from CanonicalSaleItem s where s.logicalEntityId = :logicalId "
          + "and s.sourceSystem = :source and s.supersededAt is null")
  Optional<CanonicalSaleItem> findCurrent(UUID logicalId, String source);

  @Query(
      "select s from CanonicalSaleItem s where s.logicalEntityId = :logicalId "
          + "and s.sourceSystem = :source and s.recordedAt <= :asOf "
          + "and (s.supersededAt is null or s.supersededAt > :asOf)")
  Optional<CanonicalSaleItem> findKnownAt(UUID logicalId, String source, Instant asOf);

  @Query(
      """
      select s from CanonicalSaleItem s
      where s.supersededAt is null
        and s.tradingDate >= :from and s.tradingDate <= :to
        and (:category is null or s.categoryName = :category)
        and (:saleNumber is null or s.saleNumber = :saleNumber)
      order by s.tradingDate desc, s.sourceRecordRef asc
      """)
  Page<CanonicalSaleItem> findCurrent(
      LocalDate from, LocalDate to, String category, String saleNumber, Pageable pageable);
}
