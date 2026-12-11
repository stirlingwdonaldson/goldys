package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class SupplierInvoiceIdentityIntegrationTest {

  private static final String HEADER =
      "Invoice,Supplier,SupplierCode,Date,StockCode,StockDescription,LineQuantity,LineTotalExTax";

  @Autowired JdbcTemplate jdbc;
  @Autowired CtInvoiceCsvIngestService csvIngest;
  @Autowired com.goldys.platform.canonical.CanonicalInvoiceLineIngest invoiceLines;
  @Autowired com.goldys.platform.ingestion.IngestionService ingestion;
  @Autowired com.goldys.platform.ingestion.SftpDeliveryRecovery recovery;

  @BeforeEach
  void clean() {
    jdbc.update(
        "truncate table stock_item, canonical_invoice_line, canonical_invoice, canonical_supplier, invoice_ingest_flag");
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(strings = {"Unknown", "CLASH"})
  void legacyIdentityHoldRollsBackOnlyThatInvoiceAndRetainsRawEvidence(String number)
      throws Exception {
    csvIngest.ingest(
        csv(
            row(
                "LEGACY-SEED",
                "Legacy Supplier",
                "",
                "2026-07-07",
                "OLD",
                "Old item",
                "1",
                "224.14")));
    jdbc.update(
        "update canonical_invoice set invoice_number=?, source_record_ref=?, supplier_logical_id=null, supplier_source_ref=null where superseded_at is null",
        number,
        number);
    jdbc.update(
        "update canonical_invoice_line set invoice_number=?, source_record_ref=?, invoice_logical_id=null where superseded_at is null",
        number,
        number + ":1");
    byte[] bytes =
        java.nio.file.Files.readString(
                java.nio.file.Path.of("src/test/resources/fixtures/ctb/invoice-identity-hold.csv"))
            .replace(",Unknown,", "," + number + ",")
            .getBytes(StandardCharsets.UTF_8);
    var parsed = new CtInvoiceCsvParser().parse(bytes).invoices();
    assertThat(parsed).hasSize(2);
    assertThat(parsed.stream().mapToInt(i -> i.lines().size()).sum()).isEqualTo(9);
    String ref = "sftp:test/" + java.util.UUID.randomUUID() + ".csv";
    for (int retry = 0; retry < 2; retry++) {
      assertThatThrownBy(() -> csvIngest.ingest(bytes, ref))
          .isInstanceOf(ConnectorFetchException.class);
    }
    assertThat(currentLineCount()).isEqualTo(4);
    assertThat(totalLineVersions()).isEqualTo(4);
    assertThat(count("canonical_invoice")).isEqualTo(2);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_supplier where name='Juice Supplier'",
                Integer.class))
        .isZero();
    assertThat(
            jdbc.queryForObject(
                "select total_amount from canonical_invoice where invoice_number='INV-WINE' and superseded_at is null",
                java.math.BigDecimal.class))
        .isEqualByComparingTo("646.78");
    assertThat(
            jdbc.queryForObject(
                "select payload_bytes from raw_record where source_record_ref=? order by fetched_at desc limit 1",
                byte[].class,
                ref))
        .isEqualTo(bytes);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_failure f join raw_record r on r.ingestion_run_id=f.ingestion_run_id where r.source_record_ref=? and f.failure_type='INVOICE_IDENTITY_WITHHELD'",
                Integer.class,
                ref))
        .isEqualTo(2);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_run r join raw_record raw on raw.ingestion_run_id=r.id where raw.source_record_ref=? and r.status='SUCCESS'",
                Integer.class,
                ref))
        .isEqualTo(2);
    assertThat(
            jdbc.queryForList(
                "select distinct stage.outcome from ingestion_stage stage join raw_record raw on raw.ingestion_run_id=stage.ingestion_run_id where raw.source_record_ref=? and stage.stage='CANONICALIZED'",
                String.class,
                ref))
        .containsExactly("SUCCESS");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_failure f join raw_record r on r.ingestion_run_id=f.ingestion_run_id where r.source_record_ref=? and f.failure_type like 'PROCESSING_%'",
                Integer.class, ref))
        .isZero();
  }

  @Test
  void aPlaceholderIsHeldEvenBeforeItCollidesWithLegacyData() {
    assertThatThrownBy(
            () ->
                csvIngest.ingest(
                    csv(row("unknown", "Supplier", "SUP", "2026-11-20", "A", "Item", "1", "10"))))
        .isInstanceOf(ConnectorFetchException.class);
    assertThat(count("canonical_invoice")).isZero();
    assertThat(currentLineCount()).isZero();
  }

  @Test
  void implausibleInvoiceDatesAreHeldForReviewWhileTheRestOfTheFileLands() {
    String farFuture = java.time.LocalDate.now().plusDays(120).toString();
    assertThatThrownBy(
            () ->
                csvIngest.ingest(
                    csv(
                        row(
                            "# 00226",
                            "Sophie Drodge",
                            "",
                            "1/10/1989",
                            "",
                            "Adjustment",
                            "1",
                            "275"),
                        row("FUT-1", "Supplier", "SUP", farFuture, "A", "Item", "1", "10"),
                        row("REAL-1", "Supplier", "SUP", "2026-11-20", "B", "Item", "1", "20"))))
        .isInstanceOf(ConnectorFetchException.class);

    assertThat(
            jdbc.queryForList(
                "select invoice_number from canonical_invoice where superseded_at is null",
                String.class))
        .containsExactly("REAL-1");
    assertThat(currentLineCount()).isEqualTo(1);
    assertThat(
            jdbc.queryForList(
                "select invoice_number || ' ' || detail from invoice_ingest_flag where flag_type='INVOICE_HELD_FOR_REVIEW' order by invoice_number",
                String.class))
        .containsExactly(
            "# 00226 Sophie Drodge: invoice date 1989-10-01 is before 2020-01-01 (placeholder)",
            "FUT-1 Supplier: invoice date " + farFuture + " is more than 60 days ahead");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_failure where failure_type='INVOICE_IDENTITY_WITHHELD' and note and detail like '%Invoice held for review: invoice date%'",
                Integer.class))
        .isEqualTo(2);
  }

  @Test
  void twoSuppliersSharingAnInvoiceNumberAreDistinct() {
    csvIngest.ingest(
        csv(
            row("INV-100", "Supplier A", "SUP-A", "2026-10-01", "STK-1", "Item A", "1", "10.00"),
            row("INV-100", "Supplier B", "SUP-B", "2026-10-01", "STK-2", "Item B", "1", "20.00")));

    assertThat(count("canonical_invoice")).isEqualTo(2);
    assertThat(count("canonical_supplier")).isEqualTo(2);
    assertThat(
            jdbc.queryForList(
                "select logical_entity_id from canonical_invoice where superseded_at is null",
                java.util.UUID.class))
        .hasSize(2);
  }

  @Test
  void reorderedLinesKeepTheirIdentity() {
    csvIngest.ingest(
        csv(
            row("INV-200", "Supplier", "SUP", "2026-10-01", "STK-1", "Item A", "1", "10.00"),
            row("INV-200", "Supplier", "SUP", "2026-10-01", "STK-2", "Item B", "1", "20.00")));
    List<java.util.UUID> before = currentLineIds();

    csvIngest.ingest(
        csv(
            row("INV-200", "Supplier", "SUP", "2026-10-01", "STK-2", "Item B", "1", "20.00"),
            row("INV-200", "Supplier", "SUP", "2026-10-01", "STK-1", "Item A", "1", "10.00")));

    assertThat(currentLineIds()).containsExactlyInAnyOrderElementsOf(before);
    assertThat(totalLineVersions()).isEqualTo(2);
  }

  @Test
  void partialDeliveryKeepsAbsentLines() {
    csvIngest.ingest(
        csv(
            row("INV-300", "Supplier", "SUP", "2026-10-01", "STK-1", "Item A", "1", "10.00"),
            row("INV-300", "Supplier", "SUP", "2026-10-01", "STK-2", "Item B", "1", "20.00")));

    csvIngest.ingest(
        csv(row("INV-300", "Supplier", "SUP", "2026-10-01", "STK-1", "Item A", "1", "10.00")));

    assertThat(currentLineCount()).isEqualTo(2);
    assertThat(totalLineVersions()).isEqualTo(2);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_invoice_line where superseded_at is not null",
                Integer.class))
        .isEqualTo(0);
  }

  @Test
  void duplicatedDeliveryIsIdempotent() {
    byte[] csv =
        csv(
            row("INV-400", "Supplier", "SUP", "2026-10-01", "STK-1", "Item A", "1", "10.00"),
            row("INV-400", "Supplier", "SUP", "2026-10-01", "STK-2", "Item B", "1", "20.00"));

    csvIngest.ingest(csv);
    csvIngest.ingest(csv);

    assertThat(currentLineCount()).isEqualTo(2);
    assertThat(totalLineVersions()).isEqualTo(2);
    assertThat(count("canonical_invoice")).isEqualTo(1);
  }

  @Test
  void supplierRenamePreservesIdentity() {
    csvIngest.ingest(
        csv(row("INV-500", "Old Name", "SUP", "2026-10-01", "STK-1", "Item A", "1", "10.00")));
    csvIngest.ingest(
        csv(
            row(
                "INV-500",
                "Renamed Supplier",
                "SUP",
                "2026-10-01",
                "STK-1",
                "Item A",
                "1",
                "10.00")));

    assertThat(count("canonical_supplier")).isEqualTo(2);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_supplier where superseded_at is null",
                Integer.class))
        .isEqualTo(1);
  }

  @Test
  void invoiceLinesRecordSupplierScopedStockItems() {
    csvIngest.ingest(
        csv(row("INV-600", "Supplier", "SUP", "2026-10-01", "STK-1", "Item A", "1", "10.00")));

    assertThat(
            jdbc.queryForObject(
                "select count(*) from stock_item where superseded_at is null", Integer.class))
        .isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "select supplier_logical_id is not null from stock_item where superseded_at is null",
                Boolean.class))
        .isTrue();
  }

  @Test
  void reviewLegacyLineIsNotDuplicatedByFirstScopedReplay() {
    byte[] bytes =
        csv(row("LEGACY", "Supplier", "SUP", "2026-10-01", "STK-1", "Item", "1", "10.00"));
    csvIngest.ingest(bytes);
    jdbc.update(
        "update canonical_invoice set source_record_ref=invoice_number, supplier_logical_id=null, supplier_source_ref=null where superseded_at is null");
    jdbc.update(
        "update canonical_invoice_line set source_record_ref=invoice_number||':1', invoice_logical_id=null where superseded_at is null");
    csvIngest.ingest(bytes);
    assertThat(currentLineCount()).isEqualTo(1);
  }

  @Test
  void reviewOtherSupplierPdfLinesAreNotSuperseded() {
    String header = HEADER + ",InvoiceTotalExTax";
    csvIngest.ingest(
        (header
                + "\n"
                + row("SAME", "Supplier A", "SUP-A", "2026-10-01", "A", "Item A", "1", "10.00")
                + ",100")
            .getBytes(StandardCharsets.UTF_8));
    java.util.UUID raw =
        jdbc.queryForObject(
            "select raw_record_id from canonical_invoice where superseded_at is null",
            java.util.UUID.class);
    java.util.UUID parent =
        jdbc.queryForObject(
            "select logical_entity_id from canonical_invoice where superseded_at is null",
            java.util.UUID.class);
    jdbc.update(
        "insert into canonical_invoice_line(id,logical_entity_id,source_system,source_record_ref,raw_record_id,invoice_number,invoice_logical_id,invoice_date,product_name_key,quantity,unit_cost,line_total,origin,valid_from,recorded_at) values(?,?,'CTB','review-pdf',?,'SAME',?,'2026-10-01','pdf-item',1,90,90,'PDF',now(),now())",
        java.util.UUID.randomUUID(),
        java.util.UUID.randomUUID(),
        raw,
        parent);
    csvIngest.ingest(
        (header
                + "\n"
                + row("SAME", "Supplier B", "SUP-B", "2026-10-01", "B", "Item B", "1", "20.00")
                + ",20")
            .getBytes(StandardCharsets.UTF_8));
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_invoice_line where origin='PDF' and superseded_at is null",
                Integer.class))
        .isEqualTo(1);
  }

  @Test
  void unreconciledPartialDeliveryIsWithheldAtomicallyAndRawEvidenceRetained() {
    String header = HEADER + ",InvoiceTotalExTax";
    csvIngest.ingest(
        (header
                + "\n"
                + row("REV", "Supplier", "SUP", "2026-10-01", "A", "Item", "1", "10")
                + ",10")
            .getBytes(StandardCharsets.UTF_8));
    int rawBefore = count("raw_record");
    org.assertj.core.api.Assertions.assertThatThrownBy(
            () ->
                csvIngest.ingest(
                    (header
                            + "\n"
                            + row("REV", "Supplier", "SUP", "2026-10-01", "A", "Item", "1", "20")
                            + ",25")
                        .getBytes(StandardCharsets.UTF_8)))
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageContaining("identity or revision requires review");
    assertThat(count("raw_record")).isEqualTo(rawBefore + 1);
    assertThat(currentLineCount()).isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "select amount_ex_tax from canonical_invoice where superseded_at is null",
                java.math.BigDecimal.class))
        .isEqualByComparingTo("10");
    assertThat(
            jdbc.queryForObject(
                "select line_total from canonical_invoice_line where superseded_at is null",
                java.math.BigDecimal.class))
        .isEqualByComparingTo("10");
  }

  @Test
  void reconciledRevisionsFinishTheSftpDeliveryAndPreserveHistory() throws Exception {
    var fixtures = java.nio.file.Path.of("src/test/resources/fixtures/ctb");
    csvIngest.ingest(
        java.nio.file.Files.readAllBytes(fixtures.resolve("invoice-isolation-existing.csv")));
    var originalLineId =
        jdbc.queryForObject(
            "select logical_entity_id from canonical_invoice_line where invoice_number='HELD-AMOUNT' and superseded_at is null",
            java.util.UUID.class);
    jdbc.update(
        "update canonical_invoice_line set category='BEER', uom='CASE', line_total_inc_tax=0.12, line_gst_amount=0.01 where invoice_number='HELD-AMOUNT' and superseded_at is null");
    byte[] revision =
        java.nio.file.Files.readAllBytes(fixtures.resolve("invoice-isolation-revisions.csv"));
    var drop = org.mockito.Mockito.mock(com.goldys.platform.ingestion.SftpDrop.class);
    var file =
        new com.goldys.platform.ingestion.SftpDrop.SftpFile("in/revision.csv", "revision.csv");
    org.mockito.Mockito.when(drop.list()).thenReturn(java.util.List.of(file));
    org.mockito.Mockito.when(drop.download(file.path())).thenReturn(revision);

    new com.goldys.platform.ingestion.CtbSftpPull(drop, ingestion, csvIngest, null, recovery)
        .pullNow();

    org.mockito.Mockito.verify(drop).markProcessed(file.path());
    assertThat(
            jdbc.queryForObject(
                "select line_total from canonical_invoice_line where invoice_number='HELD-AMOUNT' and superseded_at is null",
                java.math.BigDecimal.class))
        .isEqualByComparingTo("0.12");
    assertThat(
            jdbc.queryForObject(
                "select sum(line_total) from canonical_invoice_line where invoice_number='HELD-ADDITION' and superseded_at is null",
                java.math.BigDecimal.class))
        .isEqualByComparingTo("10");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_invoice_line where superseded_at is null",
                Integer.class))
        .isEqualTo(6);
    assertThat(
            jdbc.queryForObject(
                "select line_total from canonical_invoice_line where invoice_number='HELD-AMOUNT' and superseded_at is not null",
                java.math.BigDecimal.class))
        .isEqualByComparingTo("0.11");
    assertThat(
            jdbc.queryForObject(
                "select quantity from canonical_invoice_line where stock_code='EXTRA' and superseded_at is null",
                java.math.BigDecimal.class))
        .isEqualByComparingTo("0");
    var run =
        jdbc.queryForObject(
            "select ingestion_run_id from raw_record where payload_bytes=? order by fetched_at desc limit 1",
            java.util.UUID.class,
            revision);
    assertThat(
            jdbc.queryForObject("select status from ingestion_run where id=?", String.class, run))
        .isEqualTo("SUCCESS");
    assertThat(
            jdbc.queryForList(
                "select outcome from ingestion_stage where ingestion_run_id=? and stage='CANONICALIZED'",
                String.class,
                run))
        .containsExactly("SUCCESS");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_failure where ingestion_run_id=?",
                Integer.class,
                run))
        .isZero();

    assertThat(
            jdbc.queryForObject(
                "select logical_entity_id from canonical_invoice_line where invoice_number='HELD-AMOUNT' and superseded_at is null",
                java.util.UUID.class))
        .isEqualTo(originalLineId);
    assertThat(
            jdbc.queryForObject(
                "select category from canonical_invoice_line where invoice_number='HELD-AMOUNT' and superseded_at is null",
                String.class))
        .isEqualTo("BEER");
    assertThat(
            jdbc.queryForObject(
                "select uom from canonical_invoice_line where invoice_number='HELD-AMOUNT' and superseded_at is null",
                String.class))
        .isEqualTo("CASE");
    assertThat(
            jdbc.queryForObject(
                "select line_gst_amount from canonical_invoice_line where invoice_number='HELD-AMOUNT' and superseded_at is null",
                java.math.BigDecimal.class))
        .isNull();
    assertThat(
            jdbc.queryForObject(
                "select line_total_inc_tax from canonical_invoice_line where invoice_number='HELD-AMOUNT' and superseded_at is null",
                java.math.BigDecimal.class))
        .isNull();
    int versions =
        jdbc.queryForObject("select count(*) from canonical_invoice_line", Integer.class);
    csvIngest.ingest(revision);
    assertThat(jdbc.queryForObject("select count(*) from canonical_invoice_line", Integer.class))
        .isEqualTo(versions);
  }

  @Test
  void unreconciledRevisionDoesNotBlockOtherInvoices() throws Exception {
    var fixtures = java.nio.file.Path.of("src/test/resources/fixtures/ctb");
    csvIngest.ingest(
        java.nio.file.Files.readAllBytes(fixtures.resolve("invoice-isolation-existing.csv")));
    byte[] mixed =
        java.nio.file.Files.readString(fixtures.resolve("invoice-isolation-revisions.csv"))
            .replace("ROUND,Rounding,1,0.12,0.12,0.12", "ROUND,Rounding,1,9,9,0.12")
            .getBytes(StandardCharsets.UTF_8);
    for (int attempt = 0; attempt < 2; attempt++) {
      assertThatThrownBy(() -> csvIngest.ingest(mixed))
          .isInstanceOfSatisfying(
              ConnectorFetchException.class,
              e -> assertThat(e.failureType()).isEqualTo("INVOICE_REVISION_WITHHELD"))
          .hasMessageContaining("1 of 5 invoices withheld");
      assertThat(count("canonical_invoice")).isEqualTo(5);
      assertThat(totalLineVersions()).isEqualTo(6);
      assertThat(currentLineCount()).isEqualTo(6);
      assertThat(
              jdbc.queryForObject(
                  "select line_total from canonical_invoice_line where invoice_number='HELD-AMOUNT' and superseded_at is null",
                  java.math.BigDecimal.class))
          .isEqualByComparingTo("0.11");
      assertThat(
              jdbc.queryForObject(
                  "select amount_ex_tax from canonical_invoice where invoice_number='HELD-AMOUNT' and superseded_at is null",
                  java.math.BigDecimal.class))
          .isEqualByComparingTo("0.11");
      var run =
          jdbc.queryForObject(
              "select ingestion_run_id from raw_record where payload_bytes=? order by fetched_at desc limit 1",
              java.util.UUID.class,
              mixed);
      assertThat(
              jdbc.queryForObject("select status from ingestion_run where id=?", String.class, run))
          .isEqualTo("SUCCESS");
      assertThat(
              jdbc.queryForList(
                  "select detail from ingestion_failure where ingestion_run_id=? and failure_type='INVOICE_REVISION_WITHHELD'",
                  String.class,
                  run))
          .singleElement()
          .asString()
          .contains(
              "Invoice at export position 2 of 5 withheld",
              "could not be reconciled",
              "retained raw record:");
    }
  }

  @Test
  void legacyTransitionAfterParentBackfillRetainsEnrichmentAndParentIdentity() {
    byte[] bytes = csv(row("OLD", "Supplier", "SUP", "2026-10-01", "A", "Item", "1", "10"));
    csvIngest.ingest(bytes);
    var parent =
        jdbc.queryForObject(
            "select logical_entity_id from canonical_invoice where superseded_at is null",
            java.util.UUID.class);
    jdbc.update(
        "update canonical_invoice set source_record_ref=invoice_number, supplier_logical_id=null, supplier_source_ref=null where superseded_at is null");
    jdbc.update(
        "update canonical_invoice_line set source_record_ref=invoice_number||':1', invoice_logical_id=null, uom='PACK', pack_size=6, line_gst_amount=1 where superseded_at is null");
    invoiceLines.backfillInvoiceLogicalId();
    csvIngest.ingest(bytes);
    assertThat(currentLineCount()).isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "select invoice_logical_id from canonical_invoice_line where superseded_at is null",
                java.util.UUID.class))
        .isEqualTo(parent);
    assertThat(
            jdbc.queryForObject(
                "select uom from canonical_invoice_line where superseded_at is null", String.class))
        .isEqualTo("PACK");
    assertThat(
            jdbc.queryForObject(
                "select line_gst_amount from canonical_invoice_line where superseded_at is null",
                java.math.BigDecimal.class))
        .isEqualByComparingTo("1");
  }

  @Test
  void identicalRepeatedLinesRetainOccurrenceIdentitiesAcrossReplay() {
    String item = row("DUP", "Supplier", "SUP", "2026-10-01", "A", "Item", "1", "10");
    csvIngest.ingest(csv(item, item));
    var ids = currentLineIds();
    csvIngest.ingest(csv(item, item));
    assertThat(currentLineIds()).containsExactlyInAnyOrderElementsOf(ids);
    assertThat(totalLineVersions()).isEqualTo(2);
  }

  @Test
  void unchangedScopedCsvRetainsIndependentEnrichmentWithoutVersionChurn() {
    byte[] bytes = csv(row("ENRICHED", "Supplier", "SUP", "2026-10-01", "A", "Item", "1", "10"));
    csvIngest.ingest(bytes);
    jdbc.update(
        "update canonical_invoice_line set category='Food', uom='PACK', line_gst_amount=1 where superseded_at is null");
    csvIngest.ingest(bytes);
    assertThat(totalLineVersions()).isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "select category from canonical_invoice_line where superseded_at is null",
                String.class))
        .isEqualTo("Food");
    assertThat(
            jdbc.queryForObject(
                "select line_gst_amount from canonical_invoice_line where superseded_at is null",
                java.math.BigDecimal.class))
        .isEqualByComparingTo("1");
  }

  @Test
  void numericFormattingDoesNotChangeLineIdentityOrCreateRevision() {
    csvIngest.ingest(csv(row("FORMAT", "Supplier", "SUP", "2026-10-01", "A", "Item", "1", "10.0")));
    var ids = currentLineIds();
    csvIngest.ingest(
        csv(row("FORMAT", "Supplier", "SUP", "2026-10-01", "A", "Item", "1.000", "10.00")));
    assertThat(currentLineIds()).containsExactlyElementsOf(ids);
    assertThat(totalLineVersions()).isEqualTo(1);
  }

  private int currentLineCount() {
    return jdbc.queryForObject(
        "select count(*) from canonical_invoice_line where superseded_at is null", Integer.class);
  }

  private int totalLineVersions() {
    return jdbc.queryForObject("select count(*) from canonical_invoice_line", Integer.class);
  }

  private List<java.util.UUID> currentLineIds() {
    return jdbc.queryForList(
        "select logical_entity_id from canonical_invoice_line where superseded_at is null",
        java.util.UUID.class);
  }

  private int count(String table) {
    return jdbc.queryForObject("select count(*) from " + table, Integer.class);
  }

  private static byte[] csv(String... rows) {
    return (HEADER + "\n" + String.join("\n", rows)).getBytes(StandardCharsets.UTF_8);
  }

  private static String row(
      String invoice,
      String supplier,
      String supplierCode,
      String date,
      String stockCode,
      String description,
      String quantity,
      String lineTotal) {
    return String.join(
        ",", invoice, supplier, supplierCode, date, stockCode, description, quantity, lineTotal);
  }
}
