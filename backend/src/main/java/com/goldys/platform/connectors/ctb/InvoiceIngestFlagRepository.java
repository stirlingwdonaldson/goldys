package com.goldys.platform.connectors.ctb;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface InvoiceIngestFlagRepository extends JpaRepository<InvoiceIngestFlag, UUID> {

  boolean existsByFlagTypeAndInvoiceNumberAndResolvedAtIsNull(
      InvoiceIngestFlagType flagType, String invoiceNumber);

  List<InvoiceIngestFlag> findAllByOrderByOccurredAtDesc();

  List<InvoiceIngestFlag> findByResolvedAtIsNullOrderByOccurredAtDesc();

  List<InvoiceIngestFlag> findByFlagTypeAndResolvedAtIsNull(InvoiceIngestFlagType flagType);

  List<InvoiceIngestFlag> findByInvoiceNumberAndPdfFilenameAndFlagTypeInAndResolvedAtIsNull(
      String invoiceNumber, String pdfFilename, List<InvoiceIngestFlagType> flagTypes);

  @Query(
      "select count(f) > 0 from InvoiceIngestFlag f where f.resolvedAt is null and f.flagType = :type "
          + "and (:invoiceNumber is null and f.invoiceNumber is null "
          + "or f.invoiceNumber = :invoiceNumber) "
          + "and (:pdfFilename is null and f.pdfFilename is null "
          + "or f.pdfFilename = :pdfFilename) "
          + "and (:detail is null and f.detail is null "
          + "or f.detail = :detail)")
  boolean existsEquivalent(
      @Param("type") InvoiceIngestFlagType type,
      @Param("invoiceNumber") String invoiceNumber,
      @Param("pdfFilename") String pdfFilename,
      @Param("detail") String detail);
}
