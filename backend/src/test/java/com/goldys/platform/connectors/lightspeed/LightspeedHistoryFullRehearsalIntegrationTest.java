package com.goldys.platform.connectors.lightspeed;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.canonical.CanonicalSaleItemIngest;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.RawLedgerQuery;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable(
    named = "GOLDYS_HISTORY_FULL_REHEARSAL",
    matches = "true")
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
      "ctb.recipes.replay=false"
    })
@AutoConfigureMockMvc
@org.springframework.test.annotation.DirtiesContext(
    classMode = org.springframework.test.annotation.DirtiesContext.ClassMode.AFTER_CLASS)
@Import(PostgresContainerConfiguration.class)
class LightspeedHistoryFullRehearsalIntegrationTest {
  @org.springframework.test.context.bean.override.mockito.MockitoBean
  com.goldys.platform.reconciliation.StartupProjectionSeeder startupProjections;

  @org.springframework.test.context.bean.override.mockito.MockitoBean
  com.goldys.platform.classification.ReviewClassificationBackfillRunner startupClassification;

  @Autowired LightspeedHistoryRecovery history;
  @Autowired LightspeedHistoryEvidence receipts;
  @Autowired com.goldys.platform.reconciliation.SaleItemProjector projector;
  @Autowired com.goldys.platform.semantic.MerchandiseHistoryQuery merchandise;
  @Autowired LightspeedHistoryManifest manifest;
  @Autowired LightspeedSaleItemCsvParser parser;
  @Autowired IngestionService ingestion;
  @Autowired RawLedgerQuery ledger;
  @Autowired JdbcTemplate jdbc;
  @Autowired MockMvc mvc;
  @Autowired com.goldys.platform.canonical.CanonicalSaleItemRepair factRepair;
  @Autowired org.springframework.transaction.PlatformTransactionManager transactions;
  @Autowired com.fasterxml.jackson.databind.ObjectMapper mapper;
  @Autowired CanonicalSaleItemIngest canonical;

  @Test
  @org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable(
      named = "GOLDYS_HISTORY_FULL_REHEARSAL",
      matches = "true")
  void fullReviewedManifestThroughAuthenticatedOperation() throws Exception {
    // Explicit opt-in private fixtures; this context is always PostgreSQL 16 Testcontainers.
    String baselinePath = System.getenv("GOLDYS_HISTORY_BASELINE");
    assertThat(baselinePath).as("Explicit private baseline path is required").isNotBlank();
    Path baselineFile = Path.of(baselinePath);
    var capture = mapper.readTree(Files.readAllBytes(baselineFile.resolveSibling("summary.json")));
    assertThat(LightspeedHistoricalRepair.sha256(Files.readAllBytes(baselineFile)))
        .isEqualTo(capture.path("baseline_sha256").asText());
    var baseline = Files.readAllLines(baselineFile);
    var historyFile = baselineFile.resolveSibling("history.ndjson");
    assertThat(LightspeedHistoricalRepair.sha256(Files.readAllBytes(historyFile)))
        .isEqualTo(capture.path("history_sha256").asText());
    var originalHistory = Files.readAllLines(historyFile);
    assertThat(capture.path("unexpected_current_identities").asInt()).isZero();
    assertThat(capture.path("date_site_conflicts").asInt()).isZero();
    String constraint =
        jdbc.queryForObject(
            "select conname from pg_constraint where conrelid='canonical_sale_item'::regclass and confrelid='raw_record'::regclass",
            String.class);
    jdbc.execute("alter table canonical_sale_item drop constraint " + constraint);
    for (int i = 0; i < originalHistory.size(); i += 500) {
      String batch =
          "["
              + String.join(
                  ",", originalHistory.subList(i, Math.min(i + 500, originalHistory.size())))
              + "]";
      jdbc.update(
          "insert into canonical_sale_item select * from jsonb_populate_recordset(null::canonical_sale_item, ?::jsonb)",
          batch);
    }
    jdbc.execute(
        "alter table canonical_sale_item add constraint "
            + constraint
            + " foreign key(raw_record_id) references raw_record(id) not valid");
    // This fresh disposable table was bulk-loaded through JDBC, before autovacuum has statistics.
    // Model the populated table's statistics explicitly; never issue this against production here.
    jdbc.execute("ANALYZE canonical_sale_item");
    jdbc.execute(
        "create table rehearsal_baseline as select * from canonical_sale_item where superseded_at is null");
    jdbc.execute("create table rehearsal_history as select * from canonical_sale_item");
    assertThat(count("rehearsal_baseline")).isEqualTo(baseline.size());
    var specification =
        mapper.readTree(getClass().getResourceAsStream("/lightspeed-history-20261126.json"));
    assertThat(
            LightspeedHistoricalRepair.sha256(
                getClass().getResourceAsStream("/lightspeed-history-20261126.json").readAllBytes()))
        .isEqualTo(capture.path("manifest_sha256").asText());
    int expectedMissing = 0, expectedCorrections = 0, sourceRows = 0;
    for (var entry : specification.path("files")) {
      byte[] bytes =
          Files.readAllBytes(
              Path.of(
                  "/home/stiring/goldys-lightspeed-handoff-20261126/original-downloads",
                  entry.path("file").asText()));
      sourceRows += manifest.load(bytes).rows().size();
      expectedMissing +=
          history.preview(bytes, LightspeedHistoryRecovery.Mode.MISSING).plan().pending();
      expectedCorrections +=
          history.preview(bytes, LightspeedHistoryRecovery.Mode.CORRECTIONS).plan().pending();
    }
    assertThat(sourceRows).isEqualTo(capture.path("source_rows").asInt());
    assertThat(expectedMissing).isEqualTo(capture.path("missing_identities").asInt());
    assertThat(sourceRows - expectedMissing).isEqualTo(baseline.size());
    int inserted = 0, corrected = 0;
    for (var mode : LightspeedHistoryRecovery.Mode.values()) {
      for (var entry : specification.path("files")) {
        byte[] bytes =
            Files.readAllBytes(
                Path.of(
                    "/home/stiring/goldys-lightspeed-handoff-20261126/original-downloads",
                    entry.path("file").asText()));
        boolean complete;
        boolean receiptChecked = false;
        do {
          var preview = history.preview(bytes, mode);
          var response =
              mvc.perform(
                      multipart("/api/connectors/lightspeed/historical-repair/manifest-apply")
                          .file(new MockMultipartFile("file", "original.csv", "text/csv", bytes))
                          .param("mode", mode.name())
                          .param("approvedPreviewSha256", preview.sha256())
                          .with(asRole("ALL", "OWNER"))
                          .with(csrf()))
                  .andExpect(status().isOk())
                  .andReturn();
          var result =
              mapper.readValue(
                  response.getResponse().getContentAsByteArray(),
                  LightspeedHistoryRecovery.Result.class);
          assertThat(result.failure()).isNull();
          int committed = result.inserted() + result.corrected();
          assertThat(result.batchReceiptRawIds()).hasSize((committed + 24) / 25);
          if (!receiptChecked && !result.batchReceiptRawIds().isEmpty()) {
            var proof = receipts.proof(result.batchReceiptRawIds().getFirst());
            assertThat(proof.batch().mode()).isEqualTo(mode);
            assertThat(proof.batch().csvRawId()).isEqualTo(result.csvRawId());
            assertThat(proof.batch().baselineSha256()).isEqualTo(preview.plan().stateSha256());
            receiptChecked = true;
          }
          assertThat(result.inserted() + result.corrected()).isBetween(0, 2000);
          assertThat(result.remaining())
              .isEqualTo(preview.plan().pending() - result.inserted() - result.corrected());
          if (!result.complete()) assertThat(result.inserted() + result.corrected()).isPositive();
          inserted += result.inserted();
          corrected += result.corrected();
          complete = result.complete();
          System.out.println(
              "HISTORY_REHEARSAL "
                  + mode
                  + " "
                  + entry.path("file").asText()
                  + " inserted="
                  + inserted
                  + " corrected="
                  + corrected
                  + " remaining="
                  + result.remaining());
        } while (!complete);
        var retry = history.preview(bytes, mode);
        assertThat(retry.plan().pending()).isZero();
        var repeated = history.apply(bytes, mode, retry.sha256());
        assertThat(repeated.inserted() + repeated.corrected()).isZero();
      }
      if (mode == LightspeedHistoryRecovery.Mode.MISSING) {
        assertThat(inserted).isEqualTo(expectedMissing);
        assertThat(
                jdbc.queryForObject(
                    "select count(*) from rehearsal_baseline b join canonical_sale_item c using(id) where to_jsonb(b)<>to_jsonb(c)",
                    Long.class))
            .isZero();
      }
    }
    assertThat(corrected).isEqualTo(expectedCorrections);
    assertThat(count("canonical_sale_item"))
        .isEqualTo(originalHistory.size() + inserted + corrected);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from rehearsal_baseline b join canonical_sale_item c using(id) where (to_jsonb(b)-'superseded_at')<>(to_jsonb(c)-'superseded_at')",
                Long.class))
        .isZero();
    assertThat(
            jdbc.queryForObject(
                "select count(*) from rehearsal_history b left join canonical_sale_item c using(id) "
                    + "where c.id is null or (b.superseded_at is not null and to_jsonb(b)<>to_jsonb(c))",
                Long.class))
        .isZero();
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_sale_item where superseded_at is null", Long.class))
        .isEqualTo(sourceRows);
    String mask =
        "array['id','recorded_at','superseded_at','raw_record_id','quantity_sold','amount','total_tax']";
    assertThat(
            jdbc.queryForObject(
                "select count(*) from rehearsal_baseline b join canonical_sale_item c on c.source_record_ref=b.source_record_ref and c.superseded_at is null where (to_jsonb(b)-"
                    + mask
                    + ")<>(to_jsonb(c)-"
                    + mask
                    + ")",
                Long.class))
        .isZero();
    for (var entry : specification.path("files")) {
      byte[] bytes =
          Files.readAllBytes(
              Path.of(
                  "/home/stiring/goldys-lightspeed-handoff-20261126/original-downloads",
                  entry.path("file").asText()));
      var export = manifest.load(bytes);
      var expected = new java.util.HashMap<String, LightspeedSaleItem>();
      export.rows().forEach(row -> expected.put(row.receiptLineId(), row));
      for (int i = 0; i < export.rows().size(); i += 1000) {
        var refs =
            export.rows().subList(i, Math.min(i + 1000, export.rows().size())).stream()
                .map(LightspeedSaleItem::receiptLineId)
                .toList();
        var current = factRepair.snapshot("LIGHTSPEED", null, refs);
        assertThat(current).hasSize(refs.size());
        for (var actual : current) {
          var row = expected.get(actual.fact().receiptLineId());
          assertThat(actual.fact().tradingDate()).isEqualTo(row.saleDate());
          assertThat(actual.fact().quantitySold()).isEqualByComparingTo(row.quantity());
          assertThat(actual.fact().amount()).isEqualByComparingTo(row.amount());
          assertThat(actual.fact().totalTax()).isEqualByComparingTo(row.totalTax());
        }
      }
    }
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_sale_item c join raw_record r on r.id=c.raw_record_id where c.superseded_at is null and r.fetcher_identity='lightspeed-history-recovery' and r.payload_sha256=encode(sha256(r.payload_bytes),'hex')",
                Long.class))
        .isEqualTo(inserted + corrected);
    assertThat(
            jdbc.queryForObject(
                "select sum(quantity_sold) from canonical_sale_item where superseded_at is null and trading_date between '2025-01-01' and '2025-12-31'",
                BigDecimal.class))
        .isEqualByComparingTo("454317");
    assertThat(
            jdbc.queryForObject(
                "select sum(amount) from canonical_sale_item where superseded_at is null and trading_date between '2025-01-01' and '2025-12-31'",
                BigDecimal.class))
        .isEqualByComparingTo("6440790.38");
    assertThat(
            jdbc.queryForObject(
                "select sum(total_tax) from canonical_sale_item where superseded_at is null and trading_date between '2025-01-01' and '2025-12-31'",
                BigDecimal.class))
        .isEqualByComparingTo("583412.68");
    projector.recomputeAll();
    assertThat(
            jdbc.queryForObject(
                "select count(*) from (select trading_date, sum(quantity_sold) quantity, sum(amount) amount from canonical_sale_item where superseded_at is null group by trading_date) c full join (select trading_date,sum(quantity) quantity,sum(amount) amount from resolved_sale_item_day group by trading_date) r using(trading_date) where c.quantity is distinct from r.quantity or c.amount is distinct from r.amount",
                Long.class))
        .isZero();
    var page =
        merchandise.products(LocalDate.of(2025, 1, 1), LocalDate.of(2025, 12, 31), "parma", 0, 200);
    var names = new java.util.TreeMap<String, BigDecimal>();
    page.items()
        .forEach(product -> names.merge(product.name(), product.quantity(), BigDecimal::add));
    assertThat(names.get("Parma")).isEqualByComparingTo("11000");
    assertThat(names.get("Chicken Parma")).isEqualByComparingTo("4986");
    assertThat(names.get("Eggplant Parma")).isEqualByComparingTo("3262");
    assertThat(names.get("$20 Parma Special")).isEqualByComparingTo("2285");
    assertThat(names.get("$20 Eggplant Parma Special")).isEqualByComparingTo("373");
    assertThat(names.get("F - Parma Sanga")).isEqualByComparingTo("145");
    assertThat(names.get("No Parma Sauce")).isEqualByComparingTo("534");
    System.out.println(
        "HISTORY_REHEARSAL_VERIFIED inserted="
            + inserted
            + " corrections="
            + corrected
            + " current="
            + sourceRows
            + " financial_mismatches=0 metadata_unchanged=true retry_inserts=0");
  }

  private RequestPostProcessor asRole(String department, String seniority) {
    var user =
        new AccountUserDetails(
            UUID.randomUUID(),
            "repair-test@example.test",
            "unused",
            "Test",
            department,
            seniority,
            true);
    return authentication(
        new UsernamePasswordAuthenticationToken(user, "unused", user.getAuthorities()));
  }

  private long count(String table) {
    return jdbc.queryForObject("select count(*) from " + table, Long.class);
  }
}
