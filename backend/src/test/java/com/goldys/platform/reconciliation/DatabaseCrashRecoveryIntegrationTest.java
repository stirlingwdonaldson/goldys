package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;

import com.goldys.platform.canonical.CanonicalDailySalesIngest;
import com.goldys.platform.canonical.CanonicalReceiptEvidenceIngest;
import com.goldys.platform.canonical.DailySalesInput;
import com.goldys.platform.canonical.ReceiptImportScope;
import com.goldys.platform.canonical.ReceiptMappingInput;
import com.goldys.platform.connectors.lightspeed.LightspeedReceiptEvidenceIngestService;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.semantic.SalesMetricsQuery;
import com.zaxxer.hikari.HikariDataSource;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;

@SpringBootTest(
    properties = {
      "app.scheduling.ctb.enabled=false",
      "ctb.sftp.enabled=false",
      "tanda.sync-enabled=false",
      "ctb.recipes.enabled=false",
      "app.projection.receipt-retry-initial-delay=3600000",
      "ctb.recipes.replay=false",
      "opentable.api-enabled=false",
      "app.ctb-detail-backfill=false",
      "app.lightspeed-backfill=false",
      "app.lightspeed-daily-sales-derivation=false",
      "app.lightspeed-sale-items-recovery.enabled=false",
      "app.lightspeed-sale-items-replay=false",
      "app.lightspeed-payments-replay=false",
      "app.opentable-reviews-canonicalize=false",
      "app.recipe-cost-canonicalize=false",
      "app.invoice-logical-id-backfill=false",
      "app.recipe-ingredients-canonicalize=false",
      "app.ctb-invoice-pdf-link-backfill=false",
      "app.source-product-sale-fact-backfill=false",
      "app.ctb-invoice-reenrich=false",
      "app.stock-wastage-canonicalize=false"
    })
@Import(DatabaseCrashRecoveryIntegrationTest.DurablePostgres.class)
@DirtiesContext
class DatabaseCrashRecoveryIntegrationTest {
  @TestConfiguration(proxyBeanMethods = false)
  static class DurablePostgres {
    @Bean
    @ServiceConnection
    PostgreSQLContainer<?> postgresContainer() throws java.io.IOException {
      int port;
      try (var available = new java.net.ServerSocket(0)) {
        port = available.getLocalPort();
      }
      var container =
          new PostgreSQLContainer<>("postgres:16-alpine")
              .withDatabaseName("goldys")
              .withUsername("goldys")
              .withPassword("goldys_test_only")
              .withCommand(
                  "postgres",
                  "-c",
                  "fsync=on",
                  "-c",
                  "synchronous_commit=on",
                  "-c",
                  "full_page_writes=on");
      container.setPortBindings(List.of(port + ":5432"));
      return container;
    }
  }

  @Autowired PostgreSQLContainer<?> postgres;
  @Autowired JdbcTemplate jdbc;
  @Autowired DataSource dataSource;
  @Autowired IngestionService ingestion;
  @Autowired CanonicalDailySalesIngest sales;
  @Autowired CanonicalReceiptEvidenceIngest receipts;
  @Autowired LightspeedReceiptEvidenceIngestService receiptImport;
  @Autowired ReceiptEvidenceProjectionQueue queue;
  @Autowired StartupProjectionSeeder seeder;
  @Autowired SalesMetricsQuery salesQuery;
  @Autowired PlatformTransactionManager transactionManager;
  @MockitoSpyBean ReceiptEvidenceProjector receiptProjector;
  private boolean restartedOwnedDatabase;

  @Test
  void databaseCrashPreservesCommittedEvidenceAndHistoryButRollsBackUncommittedPublication()
      throws Exception {
    assertThat(postgres.getContainerInfo().getConfig().getLabels())
        .containsEntry("org.testcontainers", "true");
    assertThat(postgres.getDockerImageName()).startsWith("postgres:16");
    Map<String, Object> settings =
        jdbc.queryForMap(
            """
        SELECT current_setting('server_version') AS server_version,
               current_setting('fsync') AS fsync,
               current_setting('synchronous_commit') AS synchronous_commit,
               current_setting('full_page_writes') AS full_page_writes
        """);
    assertThat(settings)
        .containsEntry("fsync", "on")
        .containsEntry("synchronous_commit", "on")
        .containsEntry("full_page_writes", "on");
    System.out.println("isolated_database_crash_settings=" + settings);

    LocalDate day = LocalDate.of(2026, 11, 5);
    UUID firstRaw = raw("first daily sale: 100");
    sales.record(sale(day, "100", firstRaw));
    UUID correctedRaw = raw("corrected daily sale: 120");
    sales.record(sale(day, "120", correctedRaw));
    var acceptedSales = salesQuery.dailySales(day, day);
    assertThat(acceptedSales)
        .singleElement()
        .satisfies(metric -> assertThat(metric.grossSales()).isEqualByComparingTo("120"));
    assertThat(jdbc.queryForObject("SELECT count(*) FROM canonical_daily_sales", Long.class))
        .isEqualTo(2);
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM canonical_daily_sales WHERE superseded_at IS NOT NULL",
                Long.class))
        .isEqualTo(1);

    doThrow(new IllegalStateException("injected publication outage"))
        .when(receiptProjector)
        .recomputeAll();
    var imported =
        receiptImport.ingest(
            ("Sales Data Receipt Line ID,Saleline Payments Sale Number,Site Numeric ID,Sales Data Sale Closed Date\ncommitted-crash-line,crash-receipt,96181,2026-11-05\n")
                .getBytes(StandardCharsets.UTF_8),
            scope(day),
            true);
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM canonical_receipt_evidence_batch WHERE raw_record_id=?",
                Long.class,
                imported.rawId()))
        .isEqualTo(1);
    var committedPending = jdbc.queryForMap("SELECT * FROM receipt_evidence_projection_state");
    assertThat((Long) committedPending.get("requested_generation"))
        .isGreaterThan((Long) committedPending.get("published_generation"));

    UUID interruptedRaw = raw("uncommitted receipt canonical publication");
    var rawBefore = rawSnapshot();
    var historyBefore =
        jdbc.queryForList(
            "SELECT to_jsonb(c)::text FROM canonical_daily_sales c ORDER BY id", String.class);
    var receiptsBefore =
        jdbc.queryForList(
            "SELECT to_jsonb(c)::text FROM canonical_receipt_evidence_batch c ORDER BY id",
            String.class);
    var transaction = new TransactionTemplate(transactionManager);
    assertThatThrownBy(
            () ->
                transaction.executeWithoutResult(
                    status -> {
                      receipts.record(
                          "MAPPING",
                          interruptedRaw,
                          interruptedRaw,
                          scope(day),
                          List.of(
                              new ReceiptMappingInput(
                                  "uncommitted-crash-line", "uncommitted-receipt", 96181, day)),
                          List.of());
                      assertThat(
                              jdbc.queryForObject(
                                  "SELECT count(*) FROM canonical_receipt_evidence_batch WHERE raw_record_id=?",
                                  Long.class,
                                  interruptedRaw))
                          .isEqualTo(1);
                      crashAndRestartOwnedDatabase();
                    }))
        .isInstanceOf(RuntimeException.class);

    assertThat(restartedOwnedDatabase).isTrue();
    dataSource.unwrap(HikariDataSource.class).getHikariPoolMXBean().softEvictConnections();
    assertThat(rawSnapshot()).isEqualTo(rawBefore);
    assertThat(
            jdbc.queryForList(
                "SELECT to_jsonb(c)::text FROM canonical_daily_sales c ORDER BY id", String.class))
        .isEqualTo(historyBefore);
    assertThat(
            jdbc.queryForList(
                "SELECT to_jsonb(c)::text FROM canonical_receipt_evidence_batch c ORDER BY id",
                String.class))
        .isEqualTo(receiptsBefore);
    assertThat(jdbc.queryForMap("SELECT * FROM receipt_evidence_projection_state"))
        .isEqualTo(committedPending);
    verifyRawHashes();
    assertThat(postgres.getLogs()).contains("database system was interrupted");

    reset(receiptProjector);
    queue.flush();
    assertThat(
            jdbc.queryForObject(
                "SELECT requested_generation=published_generation AND first_pending_at IS NULL FROM receipt_evidence_projection_state",
                Boolean.class))
        .isTrue();
    assertThat(
            jdbc.queryForObject(
                "SELECT receipt_number FROM resolved_receipt_mapping WHERE receipt_line_id='committed-crash-line'",
                String.class))
        .isEqualTo("crash-receipt");
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM resolved_receipt_mapping WHERE receipt_line_id='uncommitted-crash-line'",
                Long.class))
        .isZero();
    seeder.run(null);
    assertThat(salesQuery.dailySales(day, day)).isEqualTo(acceptedSales);
    assertThat(rawSnapshot()).isEqualTo(rawBefore);
    System.out.println(
        "isolated_database_crash_committed_raw="
            + rawBefore.size()
            + ";canonical_history="
            + historyBefore.size()
            + ";committed_receipts="
            + receiptsBefore.size()
            + ";uncommitted_canonical_rolled_back=true;projection_retry_and_rebuild_parity=true");
  }

  private void crashAndRestartOwnedDatabase() {
    String ownedId = postgres.getContainerId();
    try {
      postgres.getDockerClient().killContainerCmd(ownedId).withSignal("KILL").exec();
      postgres.getDockerClient().startContainerCmd(ownedId).exec();
      long deadline = System.nanoTime() + Duration.ofSeconds(30).toNanos();
      while (System.nanoTime() < deadline) {
        try {
          if (postgres
                  .execInContainer(
                      "pg_isready", "-U", postgres.getUsername(), "-d", postgres.getDatabaseName())
                  .getExitCode()
              == 0) {
            restartedOwnedDatabase = true;
            return;
          }
        } catch (Exception notReady) {
        }
        Thread.sleep(200);
      }
      throw new IllegalStateException("Owned crash-recovery database did not become ready");
    } catch (Exception failure) {
      throw new IllegalStateException("Owned crash-recovery database restart failed", failure);
    }
  }

  private UUID raw(String text) {
    return ingestion.ingestPush(
        "LIGHTSPEED",
        "isolated-crash-test",
        FetchMethod.FILE_EXPORT,
        "text/plain",
        text.getBytes(StandardCharsets.UTF_8),
        "UTF-8",
        "isolated-crash-test");
  }

  private DailySalesInput sale(LocalDate day, String amount, UUID rawId) {
    return new DailySalesInput(
        "LIGHTSPEED", day, new BigDecimal(amount), BigDecimal.ZERO, new BigDecimal(amount), rawId);
  }

  private ReceiptImportScope scope(LocalDate day) {
    return new ReceiptImportScope(96181, "Synthetic crash-test venue", day, day);
  }

  private List<String> rawSnapshot() {
    return jdbc.queryForList(
        "SELECT jsonb_build_array(id, payload_sha256, payload_byte_length, encode(payload_bytes,'hex'))::text FROM raw_record ORDER BY id",
        String.class);
  }

  private void verifyRawHashes() {
    jdbc.query(
        "SELECT payload_bytes, payload_sha256, payload_byte_length FROM raw_record",
        row -> {
          byte[] bytes = row.getBytes("payload_bytes");
          try {
            assertThat(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)))
                .isEqualTo(row.getString("payload_sha256"));
          } catch (java.security.NoSuchAlgorithmException unavailable) {
            throw new IllegalStateException(unavailable);
          }
          assertThat((long) bytes.length).isEqualTo(row.getLong("payload_byte_length"));
        });
  }
}
