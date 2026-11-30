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
