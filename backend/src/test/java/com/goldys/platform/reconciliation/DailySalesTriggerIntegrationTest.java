package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.canonical.CanonicalDailySalesIngest;
import com.goldys.platform.canonical.DailySalesInput;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class DailySalesTriggerIntegrationTest {

  private static final LocalDate SEP_13 = LocalDate.of(2026, 9, 13);
  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));

  @Autowired org.springframework.transaction.PlatformTransactionManager transactionManager;
  @Autowired DailySalesProjector projector;
  @Autowired JdbcTemplate jdbc;
  @Autowired CanonicalDailySalesIngest ingest;
  @Autowired DailySalesOverrideService overrideService;
  @Autowired ResolutionRuleService ruleService;
  @Autowired ResolvedDailySalesRepository resolved;
  @MockitoBean PermissionService permissions;

  @BeforeEach
  void clean() {
    jdbc.update("truncate table resolved_daily_sales");
    jdbc.update("truncate table reconciliation_exception");
    jdbc.update("truncate table canonical_daily_sales cascade");
    jdbc.update("truncate table daily_sales_override");
    jdbc.update("truncate table resolution_rule");
  }

  @Test
  void recordingCanonicalProjectsTheDateAutomatically() {
    ingest.record(input("LIGHTSPEED", SEP_13, "27650.66"));
    ingest.record(input("CTB", SEP_13, "20990.83"));

    ResolvedDailySales row = resolved.findTopByOrderByTradingDateDesc().get();
    assertThat(row.hasConflict()).isTrue();
    assertThat(row.resolutionType()).isEqualTo("conflict");
  }

  @Test
  void overrideSaveProjectsTheDate() {
    ingest.record(input("LIGHTSPEED", SEP_13, "27650.66"));
    ingest.record(input("CTB", SEP_13, "20990.83"));

    overrideService.save(OWNER, "owner@example.com", SEP_13, "LIGHTSPEED", "trust lightspeed");

    ResolvedDailySales row = resolved.findTopByOrderByTradingDateDesc().get();
    assertThat(row.hasConflict()).isFalse();
    assertThat(row.resolutionType()).isEqualTo("override");
    assertThat(row.authoritativeSource()).isEqualTo("LIGHTSPEED");
  }

  @Test
  void dailySalesRuleChangeRecomputesAllDates() {
    LocalDate sep14 = LocalDate.of(2026, 9, 14);
    ingest.record(input("LIGHTSPEED", SEP_13, "27650.66"));
    ingest.record(input("CTB", SEP_13, "20990.83"));
    ingest.record(input("LIGHTSPEED", sep14, "1000.00"));
    ingest.record(input("CTB", sep14, "2000.00"));

    ruleService.save(
        OWNER,
        "owner@example.com",
        new ResolutionRuleService.RuleInput(
            "daily_sales", "daily_sales", "priority", null, List.of("CTB")));

    assertThat(resolved.findTopByOrderByTradingDateDesc().get().hasConflict()).isFalse();
    for (ResolvedDailySales row : resolved.findAll()) {
      assertThat(row.hasConflict()).isFalse();
      assertThat(row.authoritativeSource()).isEqualTo("CTB");
    }
  }

  @Test
  void concurrentCorrectionsCommitAgreeingCanonicalAndResolvedState() throws Exception {
    ingest.record(input("LIGHTSPEED", SEP_13, "100"));
    ingest.record(input("CTB", SEP_13, "110"));
    var first = input("LIGHTSPEED", SEP_13, "200");
    var second = input("CTB", SEP_13, "200");
    serialize(() -> ingest.record(first), () -> ingest.record(second));
    assertThat(
            jdbc.queryForList(
                "select total_sales from canonical_daily_sales where trading_date=? and superseded_at is null",
                BigDecimal.class,
                SEP_13))
        .hasSize(2)
        .allSatisfy(v -> assertThat(v).isEqualByComparingTo("200"));
    assertThat(resolved.findById(SEP_13).orElseThrow().hasConflict()).isFalse();
    assertThat(resolved.findById(SEP_13).orElseThrow().totalSales()).isEqualByComparingTo("200");
  }

  @Test
  void absentCanonicalAndProjectionKeysAreSerialized() throws Exception {
    var first = input("LIGHTSPEED", SEP_13, "100");
    var second = input("LIGHTSPEED", SEP_13, "200");
    serialize(() -> ingest.record(first), () -> ingest.record(second));
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_daily_sales where trading_date=? and superseded_at is null",
                Integer.class,
                SEP_13))
        .isEqualTo(1);
    assertThat(resolved.findById(SEP_13).orElseThrow().totalSales()).isEqualByComparingTo("200");
  }

  @Test
  void rebuildWaitsForCanonicalCommitBeforeReading() throws Exception {
    var first = input("LIGHTSPEED", SEP_13, "200");
    serialize(() -> ingest.record(first), projector::recomputeAll);
    assertThat(resolved.findById(SEP_13).orElseThrow().totalSales()).isEqualByComparingTo("200");
  }

  @Test
  void overrideSeesSourceCommittedWhileItWasWaiting() throws Exception {
    var first = input("LIGHTSPEED", SEP_13, "200");
    serialize(
        () -> ingest.record(first),
        () ->
            overrideService.save(
                OWNER, "owner@example.com", SEP_13, "LIGHTSPEED", "synthetic regression"));
    assertThat(resolved.findById(SEP_13).orElseThrow().resolutionType()).isEqualTo("override");
    assertThat(resolved.findById(SEP_13).orElseThrow().totalSales()).isEqualByComparingTo("200");
  }

  @Test
  void ruleSaveAndDeleteWaitForCanonicalCommit() throws Exception {
    ingest.record(input("LIGHTSPEED", SEP_13, "100"));
    ingest.record(input("CTB", SEP_13, "110"));
    var correction = input("CTB", SEP_13, "200");
    serialize(
        () -> ingest.record(correction),
        () ->
            ruleService.save(
                OWNER,
                "owner@example.com",
                new ResolutionRuleService.RuleInput(
                    "daily_sales", "daily_sales", "priority", null, List.of("CTB"))));
    var row = resolved.findById(SEP_13).orElseThrow();
    assertThat(row.totalSales()).isEqualByComparingTo("200");
    assertThat(row.authoritativeSource()).isEqualTo("CTB");
    var id = ruleService.currentView("daily_sales", "daily_sales").orElseThrow().id();
    var next = input("LIGHTSPEED", SEP_13, "200");
    serialize(
        () -> ingest.record(next),
        () -> ruleService.delete(OWNER, "owner@example.com", id.toString()));
    assertThat(resolved.findById(SEP_13).orElseThrow().resolutionType()).isEqualTo("agreed");
  }

  @Test
  void joiningRepeatableReadWriterIsRejectedBeforeMutation() {
    var tx = new org.springframework.transaction.support.TransactionTemplate(transactionManager);
    tx.setIsolationLevel(
        org.springframework.transaction.TransactionDefinition.ISOLATION_REPEATABLE_READ);
    var observation = input("LIGHTSPEED", SEP_13, "200");
    org.assertj.core.api.Assertions.assertThatThrownBy(
            () -> tx.executeWithoutResult(status -> ingest.record(observation)))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("READ COMMITTED");
    assertThat(resolved.findById(SEP_13)).isEmpty();
  }

  private void serialize(Runnable first, Runnable second) throws Exception {
    var held = new java.util.concurrent.CountDownLatch(1);
    var release = new java.util.concurrent.CountDownLatch(1);
    var secondPid = new java.util.concurrent.atomic.AtomicInteger();
    var tx = new org.springframework.transaction.support.TransactionTemplate(transactionManager);
    try (var workers = java.util.concurrent.Executors.newFixedThreadPool(2)) {
      var a =
          workers.submit(
              () ->
                  tx.executeWithoutResult(
                      status -> {
                        first.run();
                        held.countDown();
                        try {
                          if (!release.await(15, java.util.concurrent.TimeUnit.SECONDS))
                            throw new AssertionError("release timed out");
                        } catch (InterruptedException e) {
                          Thread.currentThread().interrupt();
                          throw new AssertionError(e);
                        }
                      }));
      try {
        assertThat(held.await(15, java.util.concurrent.TimeUnit.SECONDS)).isTrue();
        var b =
            workers.submit(
                () ->
                    tx.executeWithoutResult(
                        status -> {
                          secondPid.set(
                              jdbc.queryForObject("select pg_backend_pid()", Integer.class));
                          second.run();
                        }));
        try {
          org.awaitility.Awaitility.await()
              .atMost(java.time.Duration.ofSeconds(10))
              .until(
                  () ->
                      secondPid.get() != 0
                          && Boolean.TRUE.equals(
                              jdbc.queryForObject(
                                  "select exists(select 1 from pg_locks where pid=? and locktype='advisory' and not granted)",
                                  Boolean.class,
                                  secondPid.get())));
        } finally {
          release.countDown();
        }
        a.get(15, java.util.concurrent.TimeUnit.SECONDS);
        b.get(15, java.util.concurrent.TimeUnit.SECONDS);
      } finally {
        release.countDown();
      }
    }
  }

  private DailySalesInput input(String source, LocalDate date, String total) {
    return new DailySalesInput(
        source,
        date,
        new BigDecimal(total),
        new BigDecimal("0"),
        new BigDecimal("0"),
        rawRecord(source));
  }

  private UUID rawRecord(String source) {
    UUID runId = UUID.randomUUID();
    UUID recordId = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run (id, source_system, connector_name, status, started_at, fetched_count, persisted_count) "
            + "values (?, ?, 'test', 'SUCCESS', now(), 1, 1)",
        runId,
        source);
    jdbc.update(
        "insert into raw_record (id, ingestion_run_id, source_system, fetch_method, content_type, payload_bytes, payload_sha256, payload_byte_length, fetcher_identity, fetched_at) "
            + "values (?, ?, ?, 'FILE_EXPORT', 'text/csv', ?, ?, ?, 'test', now())",
        recordId,
        runId,
        source,
        new byte[] {1},
        "0".repeat(64),
        1);
    return recordId;
  }
}
