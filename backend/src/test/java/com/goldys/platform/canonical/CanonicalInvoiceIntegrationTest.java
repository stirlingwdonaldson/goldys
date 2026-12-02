package com.goldys.platform.canonical;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class CanonicalInvoiceIntegrationTest {

  @Autowired JdbcTemplate jdbc;
  @Autowired CanonicalInvoiceService invoiceService;
  @Autowired CanonicalInvoiceIngest invoiceIngest;
  @Autowired CanonicalInvoiceRepository invoiceRepository;
  @Autowired CanonicalInvoiceLineService lineService;
  @Autowired CanonicalInvoiceLineRepository lineRepository;

  @BeforeEach
  void clean() {
    jdbc.update("truncate table canonical_invoice");
    jdbc.update("truncate table canonical_invoice_line");
  }

  @Test
  void unchangedInvoiceRetryDoesNotAppendAVersion() {
    InvoiceInput input = invoice("INV-1001", "Supplier A", "2026-09-20", "120.00");

    InvoiceIdentity first = invoiceService.record(input);
    InvoiceIdentity retry = invoiceService.record(input);

    assertThat(retry.logicalEntityId()).isEqualTo(first.logicalEntityId());
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_invoice where superseded_at is null",
                Integer.class))
        .isEqualTo(1);
  }

  @ParameterizedTest
  @ValueSource(strings = {"supplier_logical_id", "supplier_source_ref", "both"})
  void freshQualifiedCsvCompletesMissingSupplierLinksWithoutChangingTheFact(String missing) {
    InvoiceInput input = qualifiedInvoice();
    InvoiceIdentity identity = invoiceIngest.recordCsv(input, List.of(), false);
    String columns =
        missing.equals("both")
            ? "supplier_logical_id=null,supplier_source_ref=null"
            : missing + "=null";
    jdbc.update("update canonical_invoice set " + columns + " where superseded_at is null");
    CanonicalInvoice original = invoiceRepository.findAllCurrent().getFirst();

    input = qualifiedInvoice();
    invoiceIngest.recordCsv(input, List.of(), false);
    CanonicalInvoice successor = invoiceRepository.findAllCurrent().getFirst();

    assertThat(successor.id()).isNotEqualTo(original.id());
    assertThat(successor.logicalEntityId()).isEqualTo(original.logicalEntityId());
    assertThat(successor.sourceRecordRef()).isEqualTo(original.sourceRecordRef());
    assertThat(successor.validFrom()).isEqualTo(original.validFrom());
    assertThat(successor.validTo()).isEqualTo(original.validTo());
    assertThat(successor.rawRecordId()).isEqualTo(input.rawRecordId());
    assertThat(successor.sameFact(input)).isTrue();
    assertThat(successor.supplierLogicalId()).isEqualTo(identity.supplierLogicalId());
    assertThat(successor.supplierSourceRef()).isEqualTo(identity.supplierSourceRef());
    assertThat(
            jdbc.queryForObject(
                "select superseded_at from canonical_invoice where id=?",
                java.time.OffsetDateTime.class,
                original.id()))
        .isNotNull();

    invoiceIngest.recordCsv(input, List.of(), false);
    assertThat(invoiceRepository.findAllCurrent().getFirst().id()).isEqualTo(successor.id());
    assertThat(jdbc.queryForObject("select count(*) from canonical_invoice", Integer.class))
        .isEqualTo(2);
  }

  @ParameterizedTest
  @ValueSource(strings = {"supplier_logical_id", "supplier_source_ref"})
  void freshQualifiedCsvHoldsConflictingSupplierLinks(String column) {
    InvoiceInput input = qualifiedInvoice();
    invoiceIngest.recordCsv(input, List.of(), false);
    Object conflicting = column.equals("supplier_logical_id") ? UUID.randomUUID() : "OTHER";
    jdbc.update(
        "update canonical_invoice set " + column + "=? where superseded_at is null", conflicting);
    UUID original = invoiceRepository.findAllCurrent().getFirst().id();

    assertThatThrownBy(() -> invoiceIngest.recordCsv(input, List.of(), false))
        .isInstanceOf(InvoiceIdentityWithheldException.class);
    assertThat(invoiceRepository.findAllCurrent().getFirst().id()).isEqualTo(original);
    assertThat(jdbc.queryForObject("select count(*) from canonical_invoice", Integer.class))
        .isEqualTo(1);
  }

  private InvoiceInput qualifiedInvoice() {
    return new InvoiceInput(
        "CTB",
        "INV-QUALIFIED",
        "Supplier A",
        "SUP-A",
        LocalDate.of(2026, 9, 20),
        LocalDate.of(2026, 10, 20),
        new BigDecimal("123.20"),
        "PO-1",
        "ACCOUNT",
        "GST",
        new BigDecimal("100"),
        new BigDecimal("10"),
        new BigDecimal("12"),
        new BigDecimal("1.20"),
        "invoice.pdf",
        rawRecord());
  }

  @Test
  void nameFallbackObservationDoesNotCompleteMissingSupplierLinks() {
    InvoiceInput input = invoice("INV-NAME", "Supplier A", "2026-09-20", "120.00");
    invoiceIngest.recordCsv(input, List.of(), false);
    jdbc.update(
        "update canonical_invoice set supplier_logical_id=null,supplier_source_ref=null"
            + " where superseded_at is null");
    UUID original = invoiceRepository.findAllCurrent().getFirst().id();

    invoiceIngest.recordCsv(input, List.of(), false);

    CanonicalInvoice current = invoiceRepository.findAllCurrent().getFirst();
    assertThat(current.id()).isEqualTo(original);
    assertThat(current.supplierLogicalId()).isNull();
    assertThat(current.supplierSourceRef()).isNull();
  }

  @Test
  void changedLineSupersedesThePriorVersion() {
    InvoiceLineInput before = line("INV-1001", "1", "2026-09-20", "potatoes", "25.00");
    CanonicalInvoiceLine first = lineService.record(before);
    InvoiceLineInput after =
        new InvoiceLineInput(
            "CTB",
            "INV-1001:1",
            "INV-1001",
            before.invoiceLogicalId(),
            LocalDate.of(2026, 9, 20),
            "potatoes",
            null,
            new BigDecimal("2"),
            new BigDecimal("12.50"),
            new BigDecimal("27.00"),
            null,
            null,
            null,
            null,
            null,
            before.rawRecordId(),
            "CSV");

    CanonicalInvoiceLine corrected = lineService.record(after);

    assertThat(corrected.id()).isNotEqualTo(first.id());
    assertThat(corrected.logicalEntityId()).isEqualTo(first.logicalEntityId());
    assertThat(lineRepository.findAllCurrent()).hasSize(1);
    assertThat(lineRepository.findAllCurrent().get(0).lineTotal())
        .isEqualByComparingTo(new BigDecimal("27.00"));
  }

  @Test
  void persistsStockCodeAndUom() {
    InvoiceLineInput line =
        new InvoiceLineInput(
            "CTB",
            "INV-3001:1",
            "INV-3001",
            null,
            LocalDate.of(2026, 9, 20),
            "beef rump cap",
            "BEEF025",
            new BigDecimal("3.25"),
            new BigDecimal("31.50"),
            new BigDecimal("102.38"),
            null,
            "KG",
            null,
            null,
            null,
            rawRecord(),
            "CSV");
    lineService.record(line);

    assertThat(
            jdbc.queryForObject(
                "select stock_code || '|' || uom from canonical_invoice_line where invoice_number = 'INV-3001'",
                String.class))
        .isEqualTo("BEEF025|KG");
  }

  private InvoiceInput invoice(String number, String supplier, String date, String total) {
    return new InvoiceInput(
        "CTB",
        number,
        supplier,
        null,
        LocalDate.parse(date),
        null,
        new BigDecimal(total),
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        rawRecord());
  }

  private InvoiceLineInput line(
      String number, String seq, String date, String product, String lineTotal) {
    return new InvoiceLineInput(
        "CTB",
        number + ":" + seq,
        number,
        null,
        LocalDate.parse(date),
        product,
        null,
        new BigDecimal("2"),
        new BigDecimal("12.50"),
        new BigDecimal(lineTotal),
        null,
        null,
        null,
        null,
        null,
        rawRecord(),
        "CSV");
  }

  private UUID rawRecord() {
    UUID runId = UUID.randomUUID();
    UUID recordId = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run (id, source_system, connector_name, status, started_at, fetched_count, persisted_count) "
            + "values (?, 'CTB', 'test', 'SUCCESS', now(), 1, 1)",
        runId);
    jdbc.update(
        "insert into raw_record (id, ingestion_run_id, source_system, fetch_method, content_type, payload_bytes, payload_sha256, payload_byte_length, fetcher_identity, fetched_at) "
            + "values (?, ?, 'CTB', 'FILE_EXPORT', 'text/csv', ?, ?, ?, 'test', now())",
        recordId,
        runId,
        new byte[] {1},
        "0".repeat(64),
        1);
    return recordId;
  }
}
