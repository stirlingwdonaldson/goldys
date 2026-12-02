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

/** Isolated legacy-state rehearsal using retained sanitised source evidence, never production. */
@SpringBootTest(
    properties = {
      "app.scheduling.ctb.enabled=false",
      "tanda.sync-enabled=false",
      "ctb.sftp.enabled=false",
      "app.ctb-detail-backfill=false",
      "app.source-product-sale-fact-backfill=false",
      "app.lightspeed-payments-replay=false",
      "app.lightspeed-backfill=false",
      "app.lightspeed-sale-items-replay=false",
      "app.invoice-logical-id-backfill=false",
      "app.ctb-invoice-pdf-link-backfill=false",
      "app.stock-wastage-canonicalize=false",
      "app.recipe-cost-canonicalize=false",
      "app.recipe-ingredients-canonicalize=false",
      "app.ctb-invoice-reenrich=false",
      "ctb.recipes.replay=false"
    })
@Import(PostgresContainerConfiguration.class)
class InvoiceRelationshipRehearsalIntegrationTest {
  @Autowired JdbcTemplate jdbc;
  @Autowired CtInvoiceCsvIngestService ingest;

  @BeforeEach
  void clean() {
    jdbc.update(
        "truncate stock_item, canonical_invoice_line, canonical_invoice, canonical_supplier, invoice_ingest_flag");
  }

  @Test
  void structuralRecoveryPreservesEveryFinancialFieldEnrichmentAndPriorObservation()
      throws Exception {
    byte[] wine = wine();
    assertThat(new CtInvoiceCsvParser().parse(wine).invoices()).hasSize(1);
    ingest.ingest(wine);
    assertThat(count("canonical_invoice_line")).isEqualTo(3);
    jdbc.update(
        "update canonical_invoice set source_record_ref=invoice_number, supplier_logical_id=null, supplier_source_ref=null where superseded_at is null");
    jdbc.update(
        "update canonical_invoice_line set source_record_ref=invoice_number||':'||id, invoice_logical_id=null, category='BEVERAGE', uom='PACK', pack_size=6, line_gst_amount=1 where superseded_at is null");
    String headerFacts = facts("canonical_invoice");
    String lineFacts = facts("canonical_invoice_line");
    String headerHistory = history("canonical_invoice");
    String lineHistory = history("canonical_invoice_line");

    ingest.ingest(wine);

    assertThat(facts("canonical_invoice")).isEqualTo(headerFacts);
    assertThat(facts("canonical_invoice_line")).isEqualTo(lineFacts);
    assertThat(history("canonical_invoice")).isEqualTo(headerHistory);
    assertThat(history("canonical_invoice_line")).isEqualTo(lineHistory);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_invoice where superseded_at is null and supplier_logical_id is not null and supplier_source_ref is not null",
                Integer.class))
        .isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_invoice_line l join canonical_invoice i on i.logical_entity_id=l.invoice_logical_id where l.superseded_at is null and i.superseded_at is null",
                Integer.class))
        .isEqualTo(3);
    assertThat(count("canonical_invoice")).isEqualTo(2);
    assertThat(count("canonical_invoice_line")).isEqualTo(6);
    assertThat(
            jdbc.queryForObject(
                "select bool_and(old.valid_from=current.valid_from) from canonical_invoice_line old join canonical_invoice_line current using(logical_entity_id) where old.superseded_at is not null and current.superseded_at is null",
                Boolean.class))
        .isTrue();

    ingest.ingest(wine);
    List<String> rows = new String(wine, StandardCharsets.UTF_8).lines().toList();
    var reversed = new java.util.ArrayList<>(rows.subList(1, rows.size()));
    java.util.Collections.reverse(reversed);
    ingest.ingest(
        (rows.getFirst() + "\n" + String.join("\n", reversed) + "\n")
            .getBytes(StandardCharsets.UTF_8));
    byte[] subset = (rows.getFirst() + "\n" + rows.get(1) + "\n").getBytes(StandardCharsets.UTF_8);
    ingest.ingest(subset);
    assertThat(count("canonical_invoice")).isEqualTo(2);
    assertThat(count("canonical_invoice_line")).isEqualTo(6);
    assertThat(facts("canonical_invoice_line")).isEqualTo(lineFacts);
  }

  @Test
  void differentSupplierLegacyCandidateHoldsWithoutNumberOnlyReparenting() throws Exception {
    byte[] wine = wine();
    ingest.ingest(wine);
    var scopedLogicalId =
        jdbc.queryForObject(
            "select logical_entity_id from canonical_invoice where superseded_at is null",
            java.util.UUID.class);
    // A genuine bare-number legacy header has its own enduring ID. Keeping the UUID derived
    // from this incoming scoped key would manufacture two current versions of one entity,
    // rather than the different-supplier candidate this test is meant to exercise.
    var legacyLogicalId = java.util.UUID.randomUUID();
    assertThat(legacyLogicalId).isNotEqualTo(scopedLogicalId);
    jdbc.update(
        "update canonical_invoice set logical_entity_id=?, source_record_ref=invoice_number, supplier_name='Different legacy supplier', supplier_logical_id=null, supplier_source_ref=null where superseded_at is null",
        legacyLogicalId);
    jdbc.update(
        "update canonical_invoice_line set source_record_ref=invoice_number||':'||id, invoice_logical_id=null where superseded_at is null");
    String beforeHeader = history("canonical_invoice");
    String beforeLines = history("canonical_invoice_line");
    for (int retry = 0; retry < 2; retry++) {
      assertThatThrownBy(() -> ingest.ingest(wine)).isInstanceOf(ConnectorFetchException.class);
      assertThat(history("canonical_invoice")).isEqualTo(beforeHeader);
      assertThat(history("canonical_invoice_line")).isEqualTo(beforeLines);
      assertThat(count("canonical_invoice")).isEqualTo(1);
      assertThat(count("canonical_invoice_line")).isEqualTo(3);
    }
  }

  @Test
  void realFixturePlaceholderIsHeldWhileUnrelatedInvoiceContinuesAndRetryIsIdempotent()
      throws Exception {
    byte[] fixture = fixture();
    var parsed = new CtInvoiceCsvParser().parse(fixture).invoices();
    assertThat(parsed).hasSize(2);
    assertThat(parsed.stream().mapToInt(i -> i.lines().size()).sum()).isEqualTo(9);
    for (int retry = 0; retry < 2; retry++) {
      assertThatThrownBy(() -> ingest.ingest(fixture)).isInstanceOf(ConnectorFetchException.class);
    }
    assertThat(count("canonical_invoice")).isEqualTo(1);
    assertThat(count("canonical_invoice_line")).isEqualTo(3);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_invoice where invoice_number ilike 'unknown'",
                Integer.class))
        .isZero();
  }

  private byte[] fixture() throws Exception {
    try (var stream = getClass().getResourceAsStream("/fixtures/ctb/invoice-identity-hold.csv")) {
      return java.util.Objects.requireNonNull(stream).readAllBytes();
    }
  }

  private byte[] wine() throws Exception {
    List<String> rows = new String(fixture(), StandardCharsets.UTF_8).lines().toList();
    return (rows.getFirst()
            + "\n"
            + rows.stream()
                .skip(1)
                .filter(row -> row.contains(",INV-WINE,"))
                .collect(java.util.stream.Collectors.joining("\n"))
            + "\n")
        .getBytes(StandardCharsets.UTF_8);
  }

  private int count(String table) {
    return jdbc.queryForObject("select count(*) from " + table, Integer.class);
  }

  private String facts(String table) {
    // Compare all persisted fields except the explicitly permitted structural/version changes.
    return jdbc.queryForObject(
        "select coalesce(jsonb_agg(to_jsonb(t)-array['id','source_record_ref','raw_record_id','supplier_logical_id','supplier_source_ref','invoice_logical_id','valid_from','recorded_at','superseded_at'] order by logical_entity_id),'[]'::jsonb)::text from "
            + table
            + " t where superseded_at is null",
        String.class);
  }

  private String history(String table) {
    // After recovery this selects the closed original versions, proving their content survived.
    boolean closed =
        jdbc.queryForObject(
            "select exists(select 1 from " + table + " where superseded_at is not null)",
            Boolean.class);
    return jdbc.queryForObject(
        "select jsonb_agg(to_jsonb(t)-'superseded_at' order by logical_entity_id)::text from "
            + table
            + " t where superseded_at is "
            + (closed ? "not null" : "null"),
        String.class);
  }
}
