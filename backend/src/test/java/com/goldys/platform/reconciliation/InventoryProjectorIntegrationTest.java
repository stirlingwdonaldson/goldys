package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.canonical.CanonicalInvoiceLineIngest;
import com.goldys.platform.canonical.InvoiceLineInput;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class InventoryProjectorIntegrationTest {

  @Autowired JdbcTemplate jdbc;
  @Autowired CanonicalInvoiceLineIngest ingest;
  @Autowired InventoryProjector projector;
  @Autowired InventoryOverrideService overrides;
  @Autowired ResolvedInventoryDayRepository resolved;

  @BeforeEach
  void clean() {
    jdbc.update("truncate table canonical_invoice_line");
    jdbc.update("truncate table resolved_inventory_day");
    jdbc.update("truncate table inventory_override");
  }

  @Test
  void computesPurchasesFromLineTotalsWithoutInvoiceMetadata() {
    LocalDate d = LocalDate.of(2026, 9, 20);
    recordLine("INV-1001:1", "INV-1001", d, "potatoes", "25.00");
    recordLine("INV-1001:2", "INV-1001", d, "beef", "45.00");

    projector.recompute(d);

    ResolvedInventoryDay day = resolved.findByTradingDateBetweenOrderByTradingDateAsc(d, d).get(0);
    assertThat(day.purchases()).isEqualByComparingTo(new BigDecimal("70.00"));
    assertThat(day.wastage()).isNull();
    assertThat(day.stockOnHand()).isNull();
  }

  @Test
  void overridesRequireEvidenceAndKnownZeroSurvivesRebuild() {
    LocalDate date = LocalDate.of(2026, 9, 20);
    var owner =
        new com.goldys.platform.auth.UserRole(
            new com.goldys.platform.auth.DepartmentCode("ALL"),
            new com.goldys.platform.auth.SeniorityCode("OWNER"));
    org.assertj.core.api.Assertions.assertThatThrownBy(
            () -> overrides.save(owner, "test@example.com", date, BigDecimal.ZERO, "reason"))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("source evidence");
    recordLine("OVERRIDE:1", "OVERRIDE", date, "oil", "10");
    overrides.save(owner, "test@example.com", date, BigDecimal.ZERO, "counted zero");
    var incremental = resolved.findByTradingDateBetweenOrderByTradingDateAsc(date, date).getFirst();
    assertThat(incremental.purchases()).isEqualByComparingTo("0");
    projector.recomputeAll();
    assertThat(resolved.findByTradingDateBetweenOrderByTradingDateAsc(date, date))
        .usingRecursiveFieldByFieldElementComparatorIgnoringFields("resolvedAt")
        .containsExactly(incremental);
  }

  private void recordLine(
      String ref, String invoiceNumber, LocalDate date, String product, String lineTotal) {
    ingest.record(
        new InvoiceLineInput(
            "CTB",
            ref,
            invoiceNumber,
            null,
            date,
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
            "CSV"));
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

  @Test
  void movedLastLineClearsOldProjectionAndPreservesOnlyNewDate() {
    LocalDate oldDate = LocalDate.of(2026, 9, 20), newDate = oldDate.plusDays(1);
    recordLine("MOVE:1", "MOVE", oldDate, "oil", "10.00");
    assertThat(resolved.findByTradingDateBetweenOrderByTradingDateAsc(oldDate, oldDate)).hasSize(1);
    recordLine("MOVE:1", "MOVE", newDate, "oil", "10.00");
    assertThat(resolved.findByTradingDateBetweenOrderByTradingDateAsc(oldDate, oldDate)).isEmpty();
    assertThat(resolved.findByTradingDateBetweenOrderByTradingDateAsc(newDate, newDate))
        .singleElement()
        .satisfies(day -> assertThat(day.purchases()).isEqualByComparingTo("10.00"));
  }

  @Test
  void knownInvoiceAmountSurvivesUnknownQuantityAndCost() {
    LocalDate date = LocalDate.of(2026, 9, 20);
    ingest.record(
        new InvoiceLineInput(
            "CTB",
            "UNKNOWN:1",
            "UNKNOWN",
            null,
            date,
            "oil",
            null,
            null,
            null,
            new BigDecimal("25.00"),
            null,
            null,
            null,
            null,
            null,
            rawRecord(),
            "CSV"));
    assertThat(resolved.findByTradingDateBetweenOrderByTradingDateAsc(date, date))
        .singleElement()
        .satisfies(day -> assertThat(day.purchases()).isEqualByComparingTo("25.00"));
    assertThat(
            jdbc.queryForObject(
                "select quantity from canonical_invoice_line where source_record_ref='UNKNOWN:1'",
                BigDecimal.class))
        .isNull();
  }
}
