package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.*;

import com.goldys.platform.canonical.CanonicalInvoiceRelationshipPreview.Status;
import com.goldys.platform.ingestion.*;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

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
class InvoiceRelationshipPreviewIntegrationTest {
  @Autowired JdbcTemplate jdbc;
  @Autowired CtInvoiceCsvIngestService ingest;
  @Autowired IngestionService ingestion;
  @Autowired InvoiceRelationshipPreview preview;

  @BeforeEach
  void clean() {
    jdbc.update(
        "truncate stock_item,canonical_invoice_line,canonical_invoice,canonical_supplier,invoice_ingest_flag");
  }

  @Test
  void legacyRelationshipProposalIsDeterministicAndDoesNotMutateAnyCanonicalField()
      throws Exception {
    byte[] bytes = wine();
    ingest.ingest(bytes);
    jdbc.update(
        "update canonical_invoice set source_record_ref=invoice_number,supplier_logical_id=null,supplier_source_ref=null where superseded_at is null");
    jdbc.update(
        "update canonical_invoice_line set source_record_ref=invoice_number||':'||id,invoice_logical_id=null,uom='PACK',pack_size=6,line_gst_amount=1 where superseded_at is null");
    var selection = retain(bytes);
    String before = state();
    var result = preview.preview(selection);
    assertThat(result.preview().relationshipOnlyCount()).isEqualTo(1);
    var decision = result.preview().decisions().getFirst();
    assertThat(decision.status()).isEqualTo(Status.RELATIONSHIP_ONLY);
    assertThat(decision.lines()).hasSize(3);
    assertThat(decision.lines()).allMatch(l -> l.proposedParentId().equals(decision.logicalId()));
    assertThat(preview.preview(selection)).isEqualTo(result);
    var rows = new String(bytes, StandardCharsets.UTF_8).lines().toList();
    var reversed = new ArrayList<>(rows.subList(1, rows.size()));
    Collections.reverse(reversed);
    byte[] reorder =
        (rows.getFirst() + "\n" + String.join("\n", reversed) + "\n")
            .getBytes(StandardCharsets.UTF_8);
    assertThat(preview.preview(retain(reorder)).preview()).isEqualTo(result.preview());
    assertThat(state()).isEqualTo(before);
    jdbc.update("update canonical_invoice_line set line_gst_amount=2 where superseded_at is null");
    assertThat(preview.preview(selection).preview().baselineSha256())
        .isNotEqualTo(result.preview().baselineSha256());
  }

  @Test
  void missingFinancialMismatchAndSupplierAmbiguityAreHeld() throws Exception {
    byte[] bytes = wine();
    var selection = retain(bytes);
    assertThat(preview.preview(selection).preview().heldCount()).isEqualTo(1);
    ingest.ingest(bytes);
    assertThat(preview.preview(selection).preview().unchangedCount()).isEqualTo(1);
    jdbc.update(
        "update canonical_invoice_line set line_total=line_total+1 where superseded_at is null");
    String before = state();
    assertThat(preview.preview(selection).preview().heldCount()).isEqualTo(1);
    assertThat(state()).isEqualTo(before);
    jdbc.update(
        "update canonical_invoice set source_record_ref=invoice_number,supplier_name='Other supplier',supplier_logical_id=null,supplier_source_ref=null where superseded_at is null");
    before = state();
    assertThat(preview.preview(selection).preview().heldCount()).isEqualTo(1);
    assertThat(state()).isEqualTo(before);
  }

  @Test
  void invalidChecksumAndWrongSourceAreRejectedBeforeCanonicalReview() throws Exception {
    var selection = retain(wine());
    assertThatThrownBy(
            () ->
                preview.preview(
                    new InvoiceRelationshipPreview.Selection(
                        selection.rawRecordId(), "0".repeat(64))))
        .isInstanceOf(IllegalArgumentException.class);
    UUID other =
        ingestion.ingestPush(
            "LIGHTSPEED",
            "test",
            FetchMethod.FILE_EXPORT,
            "text/csv",
            wine(),
            "UTF-8",
            "ctb-invoices");
    assertThatThrownBy(
            () ->
                preview.preview(
                    new InvoiceRelationshipPreview.Selection(other, selection.payloadSha256())))
        .isInstanceOf(IllegalArgumentException.class);
    assertThat(state()).doesNotContain("INV-WINE");
  }

  @Test
  void twoSupplierHeadersSharingANumberRemainHeldWithoutAnyWrites() throws Exception {
    byte[] bytes = wine();
    ingest.ingest(bytes);
    byte[] other =
        new String(bytes, StandardCharsets.UTF_8)
            .replace("Wine Supplier", "Different Supplier")
            .getBytes(StandardCharsets.UTF_8);
    ingest.ingest(other);
    var selection = retain(bytes);
    String before = state();
    var result = preview.preview(selection).preview();
    assertThat(result.heldCount()).isEqualTo(1);
    assertThat(result.decisions().getFirst().reason())
        .isEqualTo("MISSING_OR_AMBIGUOUS_HEADER_BASELINE");
    assertThat(state()).isEqualTo(before);
  }

  @Test
  void heterogeneousSupplierHoldsAndDecisionDigestAreStableAcrossReorderedInput() throws Exception {
    byte[] bytes = wine();
    ingest.ingest(bytes);
    jdbc.update(
        "update canonical_invoice_line set line_total=line_total+1 where superseded_at is null");
    var rows = new String(bytes, StandardCharsets.UTF_8).lines().toList();
    var combined = new ArrayList<>(rows.subList(1, rows.size()));
    combined.addAll(
        rows.stream().skip(1).map(r -> r.replace("Wine Supplier", "Different Supplier")).toList());
    byte[] forward =
        (rows.getFirst() + "\n" + String.join("\n", combined) + "\n")
            .getBytes(StandardCharsets.UTF_8);
    Collections.reverse(combined);
    byte[] reverse =
        (rows.getFirst() + "\n" + String.join("\n", combined) + "\n")
            .getBytes(StandardCharsets.UTF_8);
    var first = preview.preview(retain(forward));
    var second = preview.preview(retain(reverse));
    assertThat(first.payloadSha256()).isNotEqualTo(second.payloadSha256());
    assertThat(first.preview()).isEqualTo(second.preview());
    assertThat(first.preview().relationshipSha256()).matches("[0-9a-f]{64}");
    assertThat(first.preview().heldCount()).isEqualTo(2);
    assertThat(first.preview().decisions())
        .extracting(d -> d.incomingSupplierRef())
        .containsExactly("name:different supplier", "name:wine supplier");
    assertThat(first.preview().decisions())
        .extracting(d -> d.reason())
        .containsExactly("MISSING_OR_CHANGED_SUPPLIER_BASELINE", "LINE_FIELDS_DIFFER");
    assertThat(first.preview().decisions()).allMatch(d -> d.proposedSupplierRef() == null);
  }

  @Test
  void subsetPreviewRetainsBaselineAndNeverProposesRetirement() throws Exception {
    byte[] bytes = wine();
    ingest.ingest(bytes);
    var rows = new String(bytes, StandardCharsets.UTF_8).lines().toList();
    var complete = preview.preview(retain(bytes)).preview();
    String before = state();
    var subset =
        preview
            .preview(
                retain(
                    (rows.getFirst() + "\n" + rows.get(1) + "\n").getBytes(StandardCharsets.UTF_8)))
            .preview();
    assertThat(subset.unchangedCount()).isEqualTo(1);
    assertThat(subset.decisions().getFirst().lines()).hasSize(1);
    assertThat(subset.baselineSha256()).isEqualTo(complete.baselineSha256());
    assertThat(subset.relationshipSha256()).isNotEqualTo(complete.relationshipSha256());
    assertThat(state()).isEqualTo(before);
  }

  @Test
  void ambiguousRepeatedLegacyOccurrencesStayHeld() throws Exception {
    var rows = new String(wine(), StandardCharsets.UTF_8).lines().toList();
    byte[] repeated =
        (rows.getFirst() + "\n" + rows.get(1) + "\n" + rows.get(1) + "\n")
            .getBytes(StandardCharsets.UTF_8);
    ingest.ingest(repeated);
    jdbc.update(
        "update canonical_invoice_line set source_record_ref=invoice_number||':'||id,invoice_logical_id=null where superseded_at is null");
    String before = state();
    var result = preview.preview(retain(repeated)).preview();
    assertThat(result.heldCount()).isEqualTo(1);
    assertThat(result.decisions().getFirst().reason()).isEqualTo("AMBIGUOUS_LINE_OCCURRENCES");
    assertThat(state()).isEqualTo(before);
  }

  @Test
  void missingQuantityStaysNullAndIsNotEquivalentToZero() throws Exception {
    var rows = new String(wine(), StandardCharsets.UTF_8).lines().toList();
    byte[] unknown =
        (rows.getFirst() + "\n" + rows.get(1).replace(",12,26.95,", ",,26.95,") + "\n")
            .getBytes(StandardCharsets.UTF_8);
    ingest.ingest(unknown);
    assertThat(
            jdbc.queryForObject(
                "select quantity from canonical_invoice_line where superseded_at is null",
                java.math.BigDecimal.class))
        .isNull();
    var selection = retain(unknown);
    assertThat(preview.preview(selection).preview().unchangedCount()).isEqualTo(1);
    jdbc.update("update canonical_invoice_line set quantity=0 where superseded_at is null");
    assertThat(preview.preview(selection).preview().heldCount()).isEqualTo(1);
  }

  private InvoiceRelationshipPreview.Selection retain(byte[] bytes) throws Exception {
    UUID id =
        ingestion.ingestPush(
            "CTB",
            "ctb-invoices",
            FetchMethod.FILE_EXPORT,
            "text/csv",
            bytes,
            "UTF-8",
            "ctb-invoices");
    return new InvoiceRelationshipPreview.Selection(
        id, HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)));
  }

  private byte[] wine() throws Exception {
    try (var stream = getClass().getResourceAsStream("/fixtures/ctb/invoice-identity-hold.csv")) {
      var rows =
          new String(Objects.requireNonNull(stream).readAllBytes(), StandardCharsets.UTF_8)
              .lines()
              .toList();
      return (rows.getFirst()
              + "\n"
              + rows.stream()
                  .skip(1)
                  .filter(r -> r.contains(",INV-WINE,"))
                  .collect(java.util.stream.Collectors.joining("\n"))
              + "\n")
          .getBytes(StandardCharsets.UTF_8);
    }
  }

  private String state() {
    StringBuilder result = new StringBuilder();
    for (String table :
        List.of("canonical_supplier", "canonical_invoice", "canonical_invoice_line"))
      result.append(
          jdbc.queryForObject(
              "select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]'::jsonb)::text from "
                  + table
                  + " t",
              String.class));
    return result.toString();
  }
}
