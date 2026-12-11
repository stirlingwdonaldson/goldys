package com.goldys.platform.canonical;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface CanonicalInvoiceLineRepository extends BitemporalRepository<CanonicalInvoiceLine> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "select l from CanonicalInvoiceLine l where l.sourceRecordRef = :ref "
          + "and l.sourceSystem = :source and l.supersededAt is null")
  Optional<CanonicalInvoiceLine> lockCurrentSourceFact(String source, String ref);

  @Query("select l from CanonicalInvoiceLine l where l.supersededAt is null")
  List<CanonicalInvoiceLine> findAllCurrent();

  @Query(
      "select l from CanonicalInvoiceLine l where l.invoiceLogicalId is null and l.supersededAt is null")
  List<CanonicalInvoiceLine> findCurrentWithNullInvoiceLogicalId();

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "select l from CanonicalInvoiceLine l where l.invoiceNumber = :invoiceNumber "
          + "and l.supersededAt is null")
  List<CanonicalInvoiceLine> lockCurrentByInvoiceNumber(String invoiceNumber);

  @Query(
      "select count(l) from CanonicalInvoiceLine l where l.invoiceNumber = :invoiceNumber "
          + "and l.supersededAt is null")
  long countCurrentByInvoiceNumber(String invoiceNumber);

  @Query(
      "select l from CanonicalInvoiceLine l where l.invoiceNumber = :invoiceNumber "
          + "and l.supersededAt is null")
  List<CanonicalInvoiceLine> findCurrentByInvoiceNumber(String invoiceNumber);

  @Query(
      "select l from CanonicalInvoiceLine l where l.invoiceNumber = :invoiceNumber "
          + "and l.origin = 'PDF' and l.supersededAt is null")
  List<CanonicalInvoiceLine> findCurrentPdfOriginByInvoiceNumber(String invoiceNumber);

  @Query(
      "select l from CanonicalInvoiceLine l where l.invoiceNumber = :invoiceNumber "
          + "and l.supersededAt is null and (l.origin is null or l.origin <> 'PDF')")
  List<CanonicalInvoiceLine> findCurrentCsvByInvoiceNumber(String invoiceNumber);

  @Query(
      "select l from CanonicalInvoiceLine l where l.invoiceLogicalId = :invoiceLogicalId "
          + "and l.supersededAt is null and (l.origin is null or l.origin <> 'PDF')")
  List<CanonicalInvoiceLine> findCurrentCsvByInvoiceLogicalId(UUID invoiceLogicalId);

  @Query(
      "select l from CanonicalInvoiceLine l where l.invoiceLogicalId = :invoiceId and l.supersededAt is null")
  List<CanonicalInvoiceLine> findCurrentByInvoiceId(UUID invoiceId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "select l from CanonicalInvoiceLine l where l.invoiceLogicalId = :invoiceId and l.supersededAt is null")
  List<CanonicalInvoiceLine> lockCurrentByInvoiceId(UUID invoiceId);
}
