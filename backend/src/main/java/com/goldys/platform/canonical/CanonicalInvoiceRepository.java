package com.goldys.platform.canonical;

import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface CanonicalInvoiceRepository extends BitemporalRepository<CanonicalInvoice> {
  @Query(
      "select count(distinct i.logicalEntityId) from CanonicalInvoice i where i.pdfFilename=:filename and i.supersededAt is null")
  long currentInvoiceCountForPdfFilename(String filename);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "select i from CanonicalInvoice i where i.sourceRecordRef = :ref "
          + "and i.sourceSystem = :source and i.supersededAt is null")
  Optional<CanonicalInvoice> lockCurrentSourceFact(String source, String ref);

  @Query(
      "select i.invoiceNumber from CanonicalInvoice i "
          + "where i.pdfFilename = :pdfFilename and i.supersededAt is null")
  Optional<String> currentInvoiceNumberByPdfFilename(String pdfFilename);

  @Query(
      "select i.pdfFilename from CanonicalInvoice i "
          + "where i.invoiceNumber = :invoiceNumber and i.supersededAt is null")
  List<String> currentPdfFilenamesByInvoiceNumber(String invoiceNumber);

  @Query(
      "select i.amountExTax from CanonicalInvoice i "
          + "where i.invoiceNumber = :invoiceNumber and i.supersededAt is null "
          + "order by i.recordedAt desc")
  List<BigDecimal> currentAmountsExTaxByInvoiceNumber(String invoiceNumber);

  @Query(
      "select count(i) from CanonicalInvoice i "
          + "where i.invoiceNumber = :invoiceNumber and i.supersededAt is null")
  long countCurrentByInvoiceNumber(String invoiceNumber);

  @Query(
      "select i.logicalEntityId from CanonicalInvoice i "
          + "where i.invoiceNumber = :invoiceNumber and i.supersededAt is null "
          + "order by i.recordedAt desc")
  List<UUID> currentLogicalIdsByInvoiceNumber(String invoiceNumber);

  @Query("select i from CanonicalInvoice i where i.supersededAt is null order by i.recordedAt desc")
  List<CanonicalInvoice> findAllCurrent();

  @Query(
      "select i from CanonicalInvoice i where i.pdfFilename = :filename and i.supersededAt is null")
  List<CanonicalInvoice> currentByPdfFilename(String filename);

  @Query(
      "select distinct i.logicalEntityId from CanonicalInvoice i where i.invoiceNumber = :number")
  List<UUID> allLogicalIdsByInvoiceNumber(String number);

  @Query(
      "select i from CanonicalInvoice i where i.logicalEntityId = :id and i.supersededAt is null")
  Optional<CanonicalInvoice> currentByLogicalId(UUID id);
}
