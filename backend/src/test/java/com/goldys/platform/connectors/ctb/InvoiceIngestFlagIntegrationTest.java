package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.semantic.InvoiceIngestFlagView;
import com.goldys.platform.support.PostgresContainerConfiguration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class InvoiceIngestFlagIntegrationTest {

  @Autowired JdbcTemplate jdbc;
  @Autowired InvoiceIngestFlagService flags;
  @Autowired InvoiceExceptionReviewService reviews;

  @BeforeEach
  void clean() {
    jdbc.update("truncate table invoice_ingest_flag");
  }

  @Test
  void acceptanceRetainsFinancialHoldAndRawAuditWithoutResolvingTheFlag() {
    flags.flag(
        InvoiceIngestFlagType.INVOICE_AMOUNT_BASIS_UNVERIFIED,
        "INV-REVIEW",
        null,
        null,
        "Unknown basis");
    var flag = flags.listOpenFlags().getFirst();
    var actor = java.util.UUID.randomUUID();
    var owner =
        new com.goldys.platform.auth.UserRole(
            new com.goldys.platform.auth.DepartmentCode("ALL"),
            new com.goldys.platform.auth.SeniorityCode("OWNER"));
    reviews.accept(
        owner, actor, flag.id(), "Checked supplier original; accepted qualified evidence");
    var accepted = flags.listOpenFlags().getFirst();
    assertThat(accepted.acceptedAt()).isNotNull();
    assertThat(accepted.acceptedBy()).isEqualTo(actor);
    assertThat(accepted.acceptanceReason()).contains("supplier original");
    assertThat(flags.hasUnverifiedAmountBasis("INV-REVIEW")).isTrue();
    String evidence =
        jdbc.queryForObject(
            "select convert_from(r.payload_bytes, 'UTF8') from raw_record r join invoice_ingest_flag f on f.acceptance_raw_id=r.id where f.id=?",
            String.class,
            flag.id());
    assertThat(evidence)
        .contains(actor.toString(), flag.id().toString(), "ACCEPT_EXCEPTION", "supplier original");
    org.assertj.core.api.Assertions.assertThatThrownBy(
            () -> reviews.accept(owner, actor, flag.id(), "Overwrite audit"))
        .isInstanceOf(IllegalArgumentException.class);
    flags.flag(
        InvoiceIngestFlagType.INVOICE_AMOUNT_BASIS_UNVERIFIED,
        "INV-REVIEW",
        null,
        null,
        "Unknown basis");
    assertThat(flags.listOpenFlags()).hasSize(1);
  }

  @Test
  void nonOwnerCannotAcceptAnException() {
    flags.flag(InvoiceIngestFlagType.MISSING_PDF, "INV-REVIEW", null, null, "Missing");
    var role =
        new com.goldys.platform.auth.UserRole(
            new com.goldys.platform.auth.DepartmentCode("BOH"),
            new com.goldys.platform.auth.SeniorityCode("MANAGER"));
    org.assertj.core.api.Assertions.assertThatThrownBy(
            () ->
                reviews.accept(
                    role,
                    java.util.UUID.randomUUID(),
                    flags.listOpenFlags().getFirst().id(),
                    "Reviewed"))
        .isInstanceOf(com.goldys.platform.auth.AccessDeniedException.class);
    assertThat(flags.listOpenFlags().getFirst().acceptedAt()).isNull();
  }

  @Test
  void successfulExtractionClearsOnlyTheSameDocumentsExtractionFailures() {
    flags.flag(InvoiceIngestFlagType.LLM_EXTRACTION_FAILED, "INV-1", "a.pdf", null, "expired key");
    flags.flag(InvoiceIngestFlagType.PDF_UNPARSEABLE, "INV-1", "a.pdf", null, "no lines");
    flags.flag(InvoiceIngestFlagType.PDF_ONLY_LINE, "INV-1", "a.pdf", "CODE", "unmatched");
    flags.flag(InvoiceIngestFlagType.LLM_EXTRACTION_FAILED, "INV-1", "b.pdf", null, "expired key");
    flags.flag(InvoiceIngestFlagType.LLM_EXTRACTION_FAILED, "INV-2", "a.pdf", null, "expired key");
    flags.flag(InvoiceIngestFlagType.LLM_EXTRACTION_FAILED, null, null, null, "expired key");

    flags.resolveExtractionFailures(null, null);
    flags.resolveExtractionFailures("INV-1", null);
    flags.resolveExtractionFailures(null, "a.pdf");
    assertThat(flags.listOpenFlags()).hasSize(6);

    flags.resolveExtractionFailures("INV-1", "a.pdf");
    flags.resolveExtractionFailures("INV-1", "a.pdf");

    assertThat(flags.listOpenFlags()).hasSize(4);
    assertThat(flags.listOpenFlags())
        .noneMatch(
            f ->
                "INV-1".equals(f.invoiceNumber())
                    && "a.pdf".equals(f.pdfFilename())
                    && !"PDF_ONLY_LINE".equals(f.flagType()));
    assertThat(flags.listFlags()).hasSize(6);

    flags.flag(InvoiceIngestFlagType.LLM_EXTRACTION_FAILED, "INV-1", "a.pdf", null, "expired key");
    flags.flag(InvoiceIngestFlagType.LLM_EXTRACTION_FAILED, "INV-1", "a.pdf", null, "expired key");
    assertThat(flags.listOpenFlags()).hasSize(5);
    assertThat(flags.listFlags()).hasSize(7);
  }

  @Test
  void amountBasisHoldPersistsAndIsNotClearedByAnotherObservation() {
    flags.flag(
        InvoiceIngestFlagType.INVOICE_AMOUNT_BASIS_UNVERIFIED, "INV-HOLD", null, null, "review");
    assertThat(flags.hasUnverifiedAmountBasis("INV-HOLD")).isTrue();
    assertThat(flags.hasUnverifiedAmountBasis("OTHER")).isFalse();
    flags.flag(InvoiceIngestFlagType.MISSING_PDF, "INV-HOLD", null, null, "missing");
    assertThat(flags.hasUnverifiedAmountBasis("INV-HOLD")).isTrue();
  }

  @Test
  void persistsAFlagWithNullableIdentityColumns() {
    flags.flag(InvoiceIngestFlagType.PDF_UNPARSEABLE, null, null, null, "no text");

    assertThat(
            jdbc.queryForObject(
                "select flag_type || '|' || coalesce(invoice_number, '') || '|' || coalesce(pdf_filename, '') || '|' || detail "
                    + "from invoice_ingest_flag",
                String.class))
        .isEqualTo("PDF_UNPARSEABLE|||no text");
  }

  @Test
  void doesNotDuplicateAnEquivalentFlag() {
    flags.flag(InvoiceIngestFlagType.MISSING_PDF, "INV-1", "a.pdf", null, "missing");
    flags.flag(InvoiceIngestFlagType.MISSING_PDF, "INV-1", "a.pdf", null, "missing");

    assertThat(jdbc.queryForObject("select count(*) from invoice_ingest_flag", Integer.class))
        .isEqualTo(1);
  }

  @Test
  void treatsNullAndNonNullDetailAsDistinct() {
    flags.flag(InvoiceIngestFlagType.PDF_ONLY_LINE, "INV-2", null, "CODE", null);
    flags.flag(InvoiceIngestFlagType.PDF_ONLY_LINE, "INV-2", null, "CODE", "desc");

    assertThat(jdbc.queryForObject("select count(*) from invoice_ingest_flag", Integer.class))
        .isEqualTo(2);
  }

  @Test
  void resolvedFlagsLeaveTheOpenListButRemainRecorded() {
    flags.flag(InvoiceIngestFlagType.PDF_ONLY_LINE, "INV-3", "a.pdf", "CODE", "desc");
    assertThat(flags.listOpenFlags()).hasSize(1);

    flags.resolve(jdbc.queryForObject("select id from invoice_ingest_flag", java.util.UUID.class));

    assertThat(flags.listOpenFlags()).isEmpty();
    assertThat(flags.listFlags()).hasSize(1);
  }

  @Test
  void persistsAnInvoiceExportIncompleteFlagAndDedupesOnIdentity() {
    flags.flag(
        InvoiceIngestFlagType.INVOICE_EXPORT_INCOMPLETE,
        "INV-1",
        "a.pdf",
        null,
        "csv short by 60.00");
    flags.flag(
        InvoiceIngestFlagType.INVOICE_EXPORT_INCOMPLETE,
        "INV-1",
        "a.pdf",
        null,
        "csv short by 60.00");

    assertThat(
            jdbc.queryForObject(
                "select flag_type || '|' || invoice_number || '|' || pdf_filename || '|' || detail "
                    + "from invoice_ingest_flag",
                String.class))
        .isEqualTo("INVOICE_EXPORT_INCOMPLETE|INV-1|a.pdf|csv short by 60.00");

    assertThat(flags.listOpenFlags())
        .singleElement()
        .extracting(
            InvoiceIngestFlagView::flagType,
            InvoiceIngestFlagView::invoiceNumber,
            InvoiceIngestFlagView::pdfFilename,
            InvoiceIngestFlagView::detail)
        .containsExactly("INVOICE_EXPORT_INCOMPLETE", "INV-1", "a.pdf", "csv short by 60.00");
  }

  @Test
  void openPdfOnlyLineFlagsExposeIdentityForReconciliation() {
    flags.flag(InvoiceIngestFlagType.PDF_ONLY_LINE, "INV-4", "a.pdf", "CODE", "lima beans");
    flags.flag(InvoiceIngestFlagType.PDF_ONLY_LINE, "INV-4", "a.pdf", "CODE2", "other");
    flags.flag(InvoiceIngestFlagType.MISSING_PDF, "INV-5", null, null, "missing");

    assertThat(flags.openPdfOnlyLineFlags())
        .extracting(
            InvoiceIngestFlagService.OpenFlag::invoiceNumber,
            InvoiceIngestFlagService.OpenFlag::stockCode,
            InvoiceIngestFlagService.OpenFlag::detail)
        .containsExactlyInAnyOrder(
            org.assertj.core.groups.Tuple.tuple("INV-4", "CODE", "lima beans"),
            org.assertj.core.groups.Tuple.tuple("INV-4", "CODE2", "other"));
  }
}
