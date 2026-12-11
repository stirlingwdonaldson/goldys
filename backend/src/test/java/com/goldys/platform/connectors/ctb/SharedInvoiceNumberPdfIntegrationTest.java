package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.goldys.platform.canonical.CanonicalInvoiceLineEnrichment;
import com.goldys.platform.canonical.CanonicalInvoiceQuery;
import com.goldys.platform.canonical.InvoiceNoteService;
import com.goldys.platform.canonical.InvoicePdfLinkService;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.port.DocumentTextExtractor;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class SharedInvoiceNumberPdfIntegrationTest {
  private static final String HEADER =
      "Invoice,Supplier,SupplierCode,Date,StockCode,StockDescription,LineQuantity,LineTotalExTax,PDF";

  @Autowired JdbcTemplate jdbc;
  @Autowired CtInvoiceCsvIngestService csvIngest;
  @Autowired IngestionService ingestion;
  @Autowired CanonicalInvoiceLineEnrichment enrichment;
  @Autowired CanonicalInvoiceQuery invoiceQuery;
  @Autowired InvoiceIngestFlagService flags;
  @Autowired InvoiceGapRecoveryService gapRecovery;
  @Autowired InvoicePdfLinkService pdfLinks;
  @Autowired InvoiceNoteService notes;

  private final DocumentTextExtractor extractor = mock(DocumentTextExtractor.class);
  private final InvoicePdfExtractor parser = mock(InvoicePdfExtractor.class);

  @BeforeEach
  void clean() {
    jdbc.update(
        "truncate table stock_item, canonical_invoice_line, canonical_invoice, canonical_supplier, invoice_ingest_flag, invoice_pdf_link");
  }

  @Test
  void aFilenameThatNamesOneInvoiceEnrichesItEvenWhenTwoSuppliersShareTheNumber() {
    csvIngest.ingest(
        (HEADER
                + "\n73,Bijhan Shayan,,30/11/2026,,Performance fee,1,250,bijhan.pdf"
                + "\n73,Suzan Dlouhy,,15/11/2026,,Performance fee,1,600,suzan.pdf")
            .getBytes(StandardCharsets.UTF_8));
    when(extractor.extractText(any(), any())).thenReturn("text");
    when(parser.extract("text"))
        .thenReturn(
            new PdfExtractedInvoice(
                "73",
                List.of(
                    new PdfExtractedLine(
                        null,
                        "Performance fee",
                        BigDecimal.ONE,
                        "EA",
                        null,
                        null,
                        null,
                        new BigDecimal("600"),
                        new BigDecimal("660"),
                        new BigDecimal("60"),
                        new BigDecimal("10"),
                        false))));
    byte[] pdf = "suzan-pdf".getBytes(StandardCharsets.UTF_8);
    UUID pdfRaw =
        ingestion.ingestPush(
            "CTB",
            "ctb-invoice-pdf",
            FetchMethod.FILE_EXPORT,
            "application/pdf",
            pdf,
            null,
            "ctb-sftp");

    flags.flag(
        InvoiceIngestFlagType.AMBIGUOUS_PDF,
        "73",
        "suzan.pdf",
        null,
        "Supplier-qualified invoice identity required; no enrichment or recovery applied");

    assertThat(service().enrich(pdf, "suzan.pdf", pdfRaw)).isTrue();

    UUID suzan =
        jdbc.queryForObject(
            "select logical_entity_id from canonical_invoice where supplier_name='Suzan Dlouhy' and superseded_at is null",
            UUID.class);
    assertThat(
            jdbc.queryForObject(
                "select invoice_logical_id from invoice_pdf_link where pdf_raw_record_id=?",
                UUID.class,
                pdfRaw))
        .isEqualTo(suzan);
    assertThat(
            jdbc.queryForList(
                "select invoice_logical_id from canonical_invoice_line where superseded_at is null and line_total_inc_tax is not null",
                UUID.class))
        .containsExactly(suzan);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from invoice_ingest_flag where flag_type='AMBIGUOUS_PDF' and resolved_at is null",
                Integer.class))
        .isZero();
  }

  @Test
  void aBareSharedNumberWithoutAUniqueFilenameIsStillRejected() {
    csvIngest.ingest(
        (HEADER
                + "\n73,Bijhan Shayan,,30/11/2026,,Performance fee,1,250,bijhan.pdf"
                + "\n73,Suzan Dlouhy,,15/11/2026,,Performance fee,1,600,suzan.pdf")
            .getBytes(StandardCharsets.UTF_8));
    when(extractor.extractText(any(), any())).thenReturn("text");
    when(parser.extract("text")).thenReturn(new PdfExtractedInvoice("73", List.of()));

    assertThat(service().enrich(new byte[] {1}, "other.pdf", UUID.randomUUID())).isFalse();
    assertThat(
            jdbc.queryForObject(
                "select count(*) from invoice_ingest_flag where flag_type='AMBIGUOUS_PDF'",
                Integer.class))
        .isEqualTo(1);
  }

  private InvoicePdfEnrichmentService service() {
    return new InvoicePdfEnrichmentService(
        extractor, parser, enrichment, invoiceQuery, flags, gapRecovery, pdfLinks, notes, false);
  }
}
