package com.goldys.platform.connectors.lightspeed;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.canonical.CanonicalSaleItemIngest;
import com.goldys.platform.canonical.SaleItemInput;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.RawLedgerQuery;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@SpringBootTest
@AutoConfigureMockMvc
@org.springframework.test.annotation.DirtiesContext(
    classMode = org.springframework.test.annotation.DirtiesContext.ClassMode.AFTER_CLASS)
@Import(PostgresContainerConfiguration.class)
class LightspeedHistoryRecoveryIntegrationTest {
  @Autowired LightspeedHistoryRecovery history;
  @Autowired LightspeedHistoryCompensation compensation;
  @Autowired com.goldys.platform.reconciliation.SaleItemProjectionListener projectionListener;
  @MockitoSpyBean LightspeedHistoryEvidence receipts;
  @MockitoSpyBean LightspeedRecoveryBudget budget;
  @Autowired com.goldys.platform.reconciliation.SaleItemProjector projector;
  @Autowired com.goldys.platform.semantic.MerchandiseHistoryQuery merchandise;
  @MockitoSpyBean LightspeedHistoryManifest manifest;
  @Autowired LightspeedSaleItemCsvParser parser;
  @Autowired IngestionService ingestion;
  @Autowired RawLedgerQuery ledger;
  @Autowired JdbcTemplate jdbc;
  @Autowired MockMvc mvc;
  @MockitoSpyBean com.goldys.platform.canonical.CanonicalSaleItemRepair factRepair;
  @Autowired org.springframework.transaction.PlatformTransactionManager transactions;
  @Autowired com.fasterxml.jackson.databind.ObjectMapper mapper;
  @MockitoSpyBean CanonicalSaleItemIngest canonical;

  @BeforeEach
  void clean() {
    reset(canonical);
    reset(manifest);
    reset(factRepair);
    reset(receipts);
    reset(budget);
    jdbc.execute("TRUNCATE TABLE canonical_sale_item");
  }

  @Test
  void manifestHttpRequiresPermissionAndFreshPreview() throws Exception {
    byte[] bytes =
        Files.readAllBytes(
            Path.of(
                "src/test/resources/fixtures/lightspeed/historical-repair/history-recovery-sanitised.csv"));
    acceptSanitisedFixture(bytes);
    var file = new MockMultipartFile("file", "original.csv", "text/csv", bytes);
    String path = "/api/connectors/lightspeed/historical-repair/manifest-";
    long rawBefore = count("raw_record");
    for (String action : List.of("preview", "apply")) {
      mvc.perform(
              multipart(path + action)
                  .file(file)
                  .param("mode", "MISSING")
                  .param("approvedPreviewSha256", "0".repeat(64))
                  .with(csrf()))
          .andExpect(status().isUnauthorized());
      mvc.perform(
              multipart(path + action)
                  .file(file)
                  .param("mode", "MISSING")
                  .param("approvedPreviewSha256", "0".repeat(64))
                  .with(csrf())
                  .with(asRole("FOH", "STAFF")))
          .andExpect(status().isForbidden());
      mvc.perform(
              multipart(path + action)
                  .file(file)
                  .param("mode", "MISSING")
                  .param("approvedPreviewSha256", "0".repeat(64))
                  .with(asRole("ALL", "OWNER")))
          .andExpect(status().isForbidden());
    }
    var response =
        mvc.perform(
                multipart(path + "preview")
                    .file(file)
                    .param("mode", "MISSING")
                    .with(asRole("ALL", "OWNER"))
                    .with(csrf()))
            .andExpect(status().isOk())
            .andReturn();
    var preview =
        mapper.readValue(
            response.getResponse().getContentAsByteArray(),
            LightspeedHistoryRecovery.Preview.class);
    assertThat(preview.plan().pending()).isEqualTo(4);
    assertThat(count("raw_record")).isEqualTo(rawBefore);
    assertThatThrownBy(
            () ->
                history.apply(bytes, LightspeedHistoryRecovery.Mode.CORRECTIONS, preview.sha256()))
        .hasMessageContaining("Preview changed");
    response =
        mvc.perform(
                multipart(path + "apply")
                    .file(file)
                    .param("mode", "MISSING")
                    .param("approvedPreviewSha256", preview.sha256())
                    .with(asRole("ALL", "OWNER"))
                    .with(csrf()))
            .andExpect(status().isOk())
            .andReturn();
    var result =
        mapper.readValue(
            response.getResponse().getContentAsByteArray(), LightspeedHistoryRecovery.Result.class);
    assertThat(result.inserted()).isEqualTo(4);
    assertThat(result.complete()).isTrue();
    assertThat(
            jdbc.queryForObject(
                "select status from ingestion_run where id=(select ingestion_run_id from raw_record where id=?)",
                String.class,
                result.csvRawId()))
        .isEqualTo("SUCCESS");
    assertThat(ledger.payloadBytes(result.csvRawId())).containsExactly(bytes);
    assertThatThrownBy(
            () -> history.apply(bytes, LightspeedHistoryRecovery.Mode.MISSING, preview.sha256()))
        .hasMessageContaining("Preview changed");
    var fresh = history.preview(bytes, LightspeedHistoryRecovery.Mode.MISSING);
    assertThat(
            history.apply(bytes, LightspeedHistoryRecovery.Mode.MISSING, fresh.sha256()).inserted())
        .isZero();
    assertThat(count("canonical_sale_item")).isEqualTo(4);
    jdbc.update(
        "update canonical_sale_item set staff_name='Fresh metadata' where id=(select id from canonical_sale_item limit 1)");
    assertThatThrownBy(
            () -> history.apply(bytes, LightspeedHistoryRecovery.Mode.MISSING, fresh.sha256()))
        .hasMessageContaining("Preview changed");
    byte[] changed = bytes.clone();
    changed[0] ^= 1;
    assertThatThrownBy(() -> history.preview(changed, LightspeedHistoryRecovery.Mode.MISSING))
        .hasMessageContaining("SHA-256");
  }

  @Test
  void manifestFailureKeepsOnlyCommittedBatchesAndFreshPreviewResumesWithoutDuplicates()
      throws Exception {
    byte[] bytes = csv("2025-12-01");
    var rows = parser.parse(bytes);
    // Use the small, committed original for failure injection; production hash validation is
    // exercised separately.
    org.mockito.Mockito.doReturn(
            new LightspeedHistoryManifest.Export(
                LightspeedHistoricalRepair.sha256(bytes), bytes, rows))
        .when(manifest)
        .load(any());
    var preview = history.preview(bytes, LightspeedHistoryRecovery.Mode.MISSING);
    var calls = new AtomicInteger();
    doAnswer(
            invocation -> {
              if (calls.get() == 0) {
                assertThat(
                        jdbc.queryForObject(
                            "select count(*) from ingestion_run where connector_name='lightspeed-history-recovery' and status='RUNNING'",
                            Long.class))
                    .isPositive();
              }
              if (calls.incrementAndGet() == 30)
                throw new IllegalStateException("Injected second-batch failure");
              return invocation.callRealMethod();
            })
        .when(canonical)
        .recordMissing(any());
    var partial = history.apply(bytes, LightspeedHistoryRecovery.Mode.MISSING, preview.sha256());
    assertThat(partial.complete()).isFalse();
    assertThat(partial.failure()).contains("BATCH_FAILED");
    assertThat(partial.inserted()).isEqualTo(75);
    assertThat(count("canonical_sale_item")).isEqualTo(75);
    assertThat(ledger.payloadBytes(partial.csvRawId())).containsExactly(bytes);
    assertThat(
            jdbc.queryForObject(
                "select status from ingestion_run where id=(select ingestion_run_id from raw_record where id=?)",
                String.class,
                partial.csvRawId()))
        .isEqualTo("PARTIAL");
    reset(canonical);
    var fresh = history.preview(bytes, LightspeedHistoryRecovery.Mode.MISSING);
    assertThat(
            history.apply(bytes, LightspeedHistoryRecovery.Mode.MISSING, fresh.sha256()).inserted())
        .isEqualTo(rows.size() - 75);
    fresh = history.preview(bytes, LightspeedHistoryRecovery.Mode.MISSING);
    assertThat(
            history.apply(bytes, LightspeedHistoryRecovery.Mode.MISSING, fresh.sha256()).inserted())
        .isZero();
    assertThat(count("canonical_sale_item")).isEqualTo(rows.size());
  }

  @Test
  void financialSuccessorPreservesAllOtherColumnsAndOldVersionAndRetryIsEmpty() throws Exception {
    byte[] bytes =
        Files.readAllBytes(
            Path.of(
                "src/test/resources/fixtures/lightspeed/historical-repair/history-recovery-sanitised.csv"));
    acceptSanitisedFixture(bytes);
    var row =
        parser.parse(bytes).stream().filter(r -> r.amount().signum() > 0).findFirst().orElseThrow();
    seed(row, "3", row.amount().multiply(new BigDecimal("3")), row.saleDate());
    jdbc.update(
        "update canonical_sale_item set total_tax=total_tax*3, sale_closed_time='18:23:45', valid_to=valid_from+interval '1 day'");
    UUID old = currentVersion(row.receiptLineId());
    String mask =
        "array['id','recorded_at','superseded_at','raw_record_id','quantity_sold','amount','total_tax']";
    String metadata =
        jdbc.queryForObject(
            "select (to_jsonb(s)-" + mask + ")::text from canonical_sale_item s where id=?",
            String.class,
            old);
    assertThatThrownBy(() -> history.preview(bytes, LightspeedHistoryRecovery.Mode.CORRECTIONS))
        .hasMessageContaining("Unapproved");
    org.mockito.Mockito.doReturn(true).when(manifest).approvedCorrection(any(), any());
    var preview = history.preview(bytes, LightspeedHistoryRecovery.Mode.CORRECTIONS);
    assertThat(preview.plan().pending()).isEqualTo(1);
    var result = history.apply(bytes, LightspeedHistoryRecovery.Mode.CORRECTIONS, preview.sha256());
    assertThat(result.corrected()).isEqualTo(1);
    assertThat(count("canonical_sale_item")).isEqualTo(2);
    UUID successor = currentVersion(row.receiptLineId());
    assertThat(
            jdbc.queryForObject(
                "select (to_jsonb(s)-" + mask + ")::text from canonical_sale_item s where id=?",
                String.class,
                successor))
        .isEqualTo(metadata);
    assertThat(
            jdbc.queryForObject(
                "select superseded_at is not null from canonical_sale_item where id=?",
                Boolean.class,
                old))
        .isTrue();
    assertThat(
            jdbc.queryForObject(
                "select quantity_sold from canonical_sale_item where id=?", BigDecimal.class, old))
        .isEqualByComparingTo("3");
    assertThat(ledger.payloadBytes(result.csvRawId())).containsExactly(bytes);
    var fresh = history.preview(bytes, LightspeedHistoryRecovery.Mode.CORRECTIONS);
    assertThat(
            history
                .apply(bytes, LightspeedHistoryRecovery.Mode.CORRECTIONS, fresh.sha256())
                .corrected())
        .isZero();
    String restoreMask = "array['id','recorded_at','superseded_at','raw_record_id']";
    String original =
        jdbc.queryForObject(
            "select (to_jsonb(s)-" + restoreMask + ")::text from canonical_sale_item s where id=?",
            String.class,
            old);
    var undoPreview = compensation.preview(result.batchReceiptRawIds().getFirst());
    assertThat(undoPreview.held()).isZero();
    var undo = compensation.apply(result.batchReceiptRawIds().getFirst(), undoPreview.sha256());
    assertThat(undo.compensated()).isEqualTo(1);
    UUID restored = currentVersion(row.receiptLineId());
    assertThat(restored).isNotIn(old, successor);
    assertThat(
            jdbc.queryForObject(
                "select (to_jsonb(s)-"
                    + restoreMask
                    + ")::text from canonical_sale_item s where id=?",
                String.class,
                restored))
        .isEqualTo(original);
    assertThat(count("canonical_sale_item")).isEqualTo(3);
    var retried = compensation.preview(result.batchReceiptRawIds().getFirst());
    assertThat(
            compensation
                .apply(result.batchReceiptRawIds().getFirst(), retried.sha256())
                .compensated())
        .isZero();
  }

  @Test
  void missingCompensationRetainsAsOfHistoryRemovesProjectionAndRequiresReceiptForRetry()
      throws Exception {
    byte[] bytes = fixture();
    var applied = recover(bytes);
    assertThat(applied.batchReceiptRawIds()).hasSize(1);
    UUID batch = applied.batchReceiptRawIds().getFirst();
    var before = java.time.Instant.now();
    projectionListener.flushPendingDates();
    assertThat(count("resolved_sale_item_day")).isPositive();
    var preview = compensation.preview(batch);
    assertThat(preview.held()).isZero();
    var result = compensation.apply(batch, preview.sha256());
    assertThat(result.compensated()).isEqualTo(4);
    assertThat(count("canonical_sale_item")).isEqualTo(4);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_sale_item where superseded_at is null", Long.class))
        .isZero();
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_sale_item where recorded_at<=? and (superseded_at is null or superseded_at>?)",
                Long.class,
                java.sql.Timestamp.from(before),
                java.sql.Timestamp.from(before)))
        .isEqualTo(4);
    projectionListener.flushPendingDates();
    assertThat(count("resolved_sale_item_day")).isZero();
    var retry = compensation.preview(batch);
    assertThat(retry.alreadyCompensated()).isTrue();
    assertThat(retry.held()).isZero();
    long raws = count("raw_record");
    assertThat(compensation.apply(batch, retry.sha256()).compensated()).isZero();
    assertThat(count("raw_record")).isEqualTo(raws);
    // A legitimate new observation followed by withdrawal is not an empty retry of this operation.
    var row = parser.parse(bytes).getFirst();
    canonical.record(LightspeedSaleItemIngestService.input(row, raw(bytes)));
    var transaction = new org.springframework.transaction.support.TransactionTemplate(transactions);
    transaction.executeWithoutResult(
        status ->
            factRepair.withdrawRecovered(
                factRepair.snapshot("LIGHTSPEED", null, List.of(row.receiptLineId())).getFirst(),
                java.time.Instant.now()));
    var changedHistory = compensation.preview(batch);
    assertThat(changedHistory.held()).isPositive();
    assertThatThrownBy(() -> compensation.apply(batch, changedHistory.sha256()))
        .hasMessageContaining("hold");
  }

  @Test
  void compensationStaleVersionAndReceiptFailureCannotPartiallyWithdrawOrLeaveEvidenceRuns()
      throws Exception {
    byte[] bytes = fixture();
    var applied = recover(bytes);
    UUID batch = applied.batchReceiptRawIds().getFirst();
    var preview = compensation.preview(batch);
    long raws = count("raw_record"), runs = count("ingestion_run");
    doThrow(new IllegalStateException("Injected receipt failure"))
        .when(receipts)
        .store(eq(LightspeedHistoryEvidence.RESULT), anyString(), any());
    assertThatThrownBy(() -> compensation.apply(batch, preview.sha256()))
        .hasMessageContaining("receipt failure");
    assertThat(count("raw_record")).isEqualTo(raws);
    assertThat(count("ingestion_run")).isEqualTo(runs);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_sale_item where superseded_at is null", Long.class))
        .isEqualTo(4);
    reset(receipts);
    var row = parser.parse(bytes).getFirst();
    seed(row, "7", new BigDecimal("77"), row.saleDate());
    assertThatThrownBy(() -> compensation.apply(batch, preview.sha256()))
        .hasMessageContaining("preview changed");
    var held = compensation.preview(batch);
    assertThat(held.held()).isPositive();
    assertThatThrownBy(() -> compensation.apply(batch, held.sha256())).hasMessageContaining("hold");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_sale_item where superseded_at is null", Long.class))
        .isEqualTo(4);
    assertThatThrownBy(() -> compensation.preview(applied.csvRawId())).hasMessageContaining("kind");
  }

  @Test
  void receiptRejectsWrongSourceUnknownSchemaAndBrokenOperationHashBinding() throws Exception {
    var applied = recover(fixture());
    UUID batch = applied.batchReceiptRawIds().getFirst();
    var proof = receipts.proof(batch);
    byte[] body = receipts.json(proof.batch());
    UUID wrongSource =
        ingestion.ingestPush(
            "CTB",
            LightspeedHistoryEvidence.BATCH,
            FetchMethod.MANUAL,
            "application/json",
            body,
            "UTF-8",
            LightspeedHistoryEvidence.BATCH,
            "history-batch:" + applied.planRawId());
    assertThatThrownBy(() -> compensation.preview(wrongSource)).hasMessageContaining("source");
    var transaction = new org.springframework.transaction.support.TransactionTemplate(transactions);
    var unknownSchema = mapper.valueToTree(proof.batch());
    ((com.fasterxml.jackson.databind.node.ObjectNode) unknownSchema).put("unexpected", true);
    UUID unknown =
        transaction.execute(
            status ->
                receipts.store(
                    LightspeedHistoryEvidence.BATCH,
                    "history-batch:" + applied.planRawId(),
                    unknownSchema));
    assertThatThrownBy(() -> compensation.preview(unknown)).hasMessageContaining("schema");
    var brokenBinding = mapper.valueToTree(proof.batch());
    ((com.fasterxml.jackson.databind.node.ObjectNode) brokenBinding)
        .put("planSha256", "0".repeat(64));
    UUID broken =
        transaction.execute(
            status ->
                receipts.store(
                    LightspeedHistoryEvidence.BATCH,
                    "history-batch:" + applied.planRawId(),
                    brokenBinding));
    assertThatThrownBy(() -> compensation.preview(broken)).hasMessageContaining("binding");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_sale_item where superseded_at is null", Long.class))
        .isEqualTo(4);
  }

  @Test
  void metadataOnlySuccessorReusingOriginalRawIdStillHoldsCompensation() throws Exception {
    var applied = recover(fixture());
    UUID batch = applied.batchReceiptRawIds().getFirst();
    var preview = compensation.preview(batch);
    var original = preview.states().getFirst().current();
    var changed =
        (com.fasterxml.jackson.databind.node.ObjectNode) mapper.valueToTree(original.fact());
    changed.put("staffName", "Reviewed later metadata");
    canonical.record(mapper.treeToValue(changed, SaleItemInput.class));
    var current =
        factRepair
            .snapshot("LIGHTSPEED", null, List.of(original.fact().receiptLineId()))
            .getFirst();
    assertThat(current.fact().rawRecordId()).isEqualTo(original.fact().rawRecordId());
    assertThat(current.fact().amount()).isEqualByComparingTo(original.fact().amount());
    assertThat(current.versionId()).isNotEqualTo(original.versionId());
    assertThatThrownBy(() -> compensation.apply(batch, preview.sha256()))
        .hasMessageContaining("preview changed");
    var held = compensation.preview(batch);
    assertThat(held.held()).isPositive();
    assertThatThrownBy(() -> compensation.apply(batch, held.sha256())).hasMessageContaining("hold");
  }

  @Test
  void compensationPermissionAndCsrfRemainMandatory() throws Exception {
    String path = "/api/connectors/lightspeed/historical-repair/compensation-";
    for (String action : List.of("preview", "apply")) {
      mvc.perform(
              org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(
                      path + action)
                  .param("batchReceiptRawId", UUID.randomUUID().toString())
                  .param("approvedPreviewSha256", "0".repeat(64))
                  .with(csrf()))
          .andExpect(status().isUnauthorized());
      mvc.perform(
              org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(
                      path + action)
                  .param("batchReceiptRawId", UUID.randomUUID().toString())
                  .param("approvedPreviewSha256", "0".repeat(64))
                  .with(csrf())
                  .with(asRole("FOH", "STAFF")))
          .andExpect(status().isForbidden());
      mvc.perform(
              org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(
                      path + action)
                  .param("batchReceiptRawId", UUID.randomUUID().toString())
                  .param("approvedPreviewSha256", "0".repeat(64))
                  .with(asRole("ALL", "OWNER")))
          .andExpect(status().isForbidden());
    }
  }

  @Test
  void compensationSourceLockWaitIsBoundedAndMakesNoChanges() throws Exception {
    byte[] bytes = fixture();
    var applied = recover(bytes);
    UUID batch = applied.batchReceiptRawIds().getFirst();
    var preview = compensation.preview(batch);
    var locked = new java.util.concurrent.CountDownLatch(1);
    var release = new java.util.concurrent.CountDownLatch(1);
    var holder =
        java.util.concurrent.CompletableFuture.runAsync(
            () -> {
              new org.springframework.transaction.support.TransactionTemplate(transactions)
                  .executeWithoutResult(
                      status -> {
                        factRepair.lockCompensation(
                            UUID.randomUUID(), List.of(preview.states().getFirst().current()));
                        locked.countDown();
                        try {
                          release.await(10, java.util.concurrent.TimeUnit.SECONDS);
                        } catch (InterruptedException e) {
                          Thread.currentThread().interrupt();
                          throw new IllegalStateException(e);
                        }
                      });
            });
    assertThat(locked.await(5, java.util.concurrent.TimeUnit.SECONDS)).isTrue();
    try {
      long start = System.nanoTime();
      assertThatThrownBy(() -> compensation.apply(batch, preview.sha256()))
          .isInstanceOf(RuntimeException.class);
      assertThat(java.time.Duration.ofNanos(System.nanoTime() - start))
          .isLessThan(java.time.Duration.ofSeconds(8));
      assertThat(
              jdbc.queryForObject(
                  "select count(*) from canonical_sale_item where superseded_at is null",
                  Long.class))
          .isEqualTo(4);
    } finally {
      release.countDown();
      holder.get(5, java.util.concurrent.TimeUnit.SECONDS);
    }
  }

  @Test
  void deadlineStopsAfterJoinedWaveAndFreshPreviewResumes() throws Exception {
    byte[] bytes = csv("2025-12-01");
    doReturn(
            new LightspeedHistoryManifest.Export(
                LightspeedHistoricalRepair.sha256(bytes), bytes, parser.parse(bytes)))
        .when(manifest)
        .load(any());
    var checks = new AtomicInteger();
    doAnswer(call -> checks.incrementAndGet() >= 3).when(budget).expired(anyLong());
    var preview = history.preview(bytes, LightspeedHistoryRecovery.Mode.MISSING);
    var partial = history.apply(bytes, LightspeedHistoryRecovery.Mode.MISSING, preview.sha256());
    assertThat(partial.failure()).contains("DEADLINE");
    assertThat(partial.inserted()).isEqualTo(100);
    assertThat(partial.batchReceiptRawIds()).hasSize(4);
    reset(budget);
    var fresh = history.preview(bytes, LightspeedHistoryRecovery.Mode.MISSING);
    assertThat(
            history.apply(bytes, LightspeedHistoryRecovery.Mode.MISSING, fresh.sha256()).inserted())
        .isEqualTo(parser.parse(bytes).size() - 100);
  }

  @Test
  void exactIdentityPreviewRejectsWrongDateWithoutRecoveryWrites() throws Exception {
    byte[] bytes = fixture();
    var row = parser.parse(bytes).getFirst();
    seed(row, "1", row.amount(), row.saleDate().plusDays(1));
    long facts = count("canonical_sale_item"),
        raws = count("raw_record"),
        runs = count("ingestion_run");
    assertThatThrownBy(() -> history.preview(bytes, LightspeedHistoryRecovery.Mode.MISSING))
        .hasMessageContaining("date/site conflict");
    assertThatThrownBy(
            () -> history.apply(bytes, LightspeedHistoryRecovery.Mode.MISSING, "0".repeat(64)))
        .hasMessageContaining("date/site conflict");
    assertThat(count("canonical_sale_item")).isEqualTo(facts);
    assertThat(count("raw_record")).isEqualTo(raws);
    assertThat(count("ingestion_run")).isEqualTo(runs);
  }

  @Test
  void compensationHistoryHoldsAtSixtyFiveVersions() throws Exception {
    var applied = recover(fixture());
    UUID batch = applied.batchReceiptRawIds().getFirst();
    var current = compensation.preview(batch).states().getFirst().current();
    for (int version = 1; version <= 64; version++) {
      var changed =
          (com.fasterxml.jackson.databind.node.ObjectNode) mapper.valueToTree(current.fact());
      changed.put("staffName", "Later metadata " + version);
      canonical.record(mapper.treeToValue(changed, SaleItemInput.class));
    }
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_sale_item where source_system='LIGHTSPEED' and source_record_ref=?",
                Long.class,
                current.fact().receiptLineId()))
        .isEqualTo(65);
    assertThatThrownBy(() -> compensation.preview(batch))
        .hasMessageContaining("history exceeds compensation bound");
    assertThatThrownBy(() -> factRepair.history("LIGHTSPEED", current.fact().receiptLineId()))
        .hasMessageContaining("history exceeds compensation bound");
  }

  private byte[] fixture() throws Exception {
    byte[] bytes =
        Files.readAllBytes(
            Path.of(
                "src/test/resources/fixtures/lightspeed/historical-repair/history-recovery-sanitised.csv"));
    acceptSanitisedFixture(bytes);
    return bytes;
  }

  private LightspeedHistoryRecovery.Result recover(byte[] bytes) {
    var preview = history.preview(bytes, LightspeedHistoryRecovery.Mode.MISSING);
    return history.apply(bytes, LightspeedHistoryRecovery.Mode.MISSING, preview.sha256());
  }

  private void acceptSanitisedFixture(byte[] bytes) {
    // Original private exports stay outside Git; the opt-in full rehearsal uses the real whitelist.
    org.mockito.Mockito.doReturn(
            new LightspeedHistoryManifest.Export(
                LightspeedHistoricalRepair.sha256(bytes), bytes, parser.parse(bytes)))
        .when(manifest)
        .load(bytes);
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

  private void seed(LightspeedSaleItem row, String quantity, BigDecimal amount, LocalDate day)
      throws Exception {
    canonical.record(
        new SaleItemInput(
            "LIGHTSPEED",
            row.receiptLineId(),
            day,
            "KNOWN-RECEIPT",
            row.itemName(),
            row.productNumber(),
            row.sku(),
            row.categoryName(),
            new BigDecimal(quantity),
            amount,
            row.soldPriceIncTax(),
            row.totalTax(),
            row.costIncTax(),
            row.orderType(),
            row.saleType(),
            "Existing staff",
            row.registerName(),
            row.tableNumber(),
            raw(csv("2025-12-01")),
            row.adjustment()));
  }

  private UUID raw(byte[] bytes) {
    return ingestion.ingestPush(
        "LIGHTSPEED", "test", FetchMethod.FILE_EXPORT, "text/csv", bytes, "UTF-8", "test");
  }

  private byte[] csv(String day) throws Exception {
    return Files.readAllBytes(
        Path.of(
            "src/test/resources/fixtures/lightspeed/historical-repair/goldys-look-9501-"
                + day
                + "-unformatted.csv"));
  }

  private LightspeedSaleItem row(List<LightspeedSaleItem> rows, String id) {
    return rows.stream().filter(r -> r.receiptLineId().equals(id)).findFirst().orElseThrow();
  }

  private UUID currentVersion(String id) {
    return jdbc.queryForObject(
        "select id from canonical_sale_item where source_system='LIGHTSPEED' and source_record_ref=? and superseded_at is null",
        UUID.class,
        id);
  }

  private String metadata(UUID id) {
    return jdbc.queryForObject(
        "select (to_jsonb(s) - array['id','recorded_at','superseded_at','raw_record_id','quantity_sold'])::text from canonical_sale_item s where id=?",
        String.class,
        id);
  }

  private long count(String table) {
    return jdbc.queryForObject("select count(*) from " + table, Long.class);
  }
}
