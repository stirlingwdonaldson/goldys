package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.canonical.CanonicalProductSalesIngest;
import com.goldys.platform.canonical.DailySalesWriteLock;
import com.goldys.platform.canonical.ProductSalesInput;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.awaitility.Awaitility;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class ProductSalesSerializationIntegrationTest {
  private static final LocalDate DATE = LocalDate.of(2026, 9, 14);
  private static final String PRODUCT = "chicken parma";
  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));

  @Autowired JdbcTemplate jdbc;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired CanonicalProductSalesIngest ingest;
  @Autowired ProductSalesProjector projector;
  @Autowired ProductSalesOverrideService overrides;
  @Autowired ResolutionRuleService rules;
  @Autowired ResolvedProductSalesRepository resolved;
  @Autowired DailySalesWriteLock dailyWriteLock;
  @MockitoBean PermissionService permissions;

  @BeforeEach
  void clean() {
    jdbc.update(
        "truncate table resolved_product_sales, reconciliation_exception, product_sales_contributor, canonical_product_sales, product_sales_override, resolution_rule");
  }

  @Test
  void concurrentSourceCorrectionsAgreeAndMatchCleanRebuild() throws Exception {
    seedConflict();
    var first = input("CTB", "30", "300");
    var second = input("LIGHTSPEED", "30", "300");

    serialize(() -> ingest.record(first), () -> ingest.record(second));

    assertThat(
            jdbc.queryForList(
                "select quantity_sold, amount from canonical_product_sales where superseded_at is null"))
        .hasSize(2)
        .allSatisfy(
            row -> {
              assertThat((BigDecimal) row.get("quantity_sold")).isEqualByComparingTo("30");
              assertThat((BigDecimal) row.get("amount")).isEqualByComparingTo("300");
            });
    assertAgreed("30", "300");
    assertThat(exceptionSnapshot()).isEmpty();
    assertMatchesRebuild();
  }

  @Test
  void absentCanonicalAndProjectionKeysSerializeAcrossSources() throws Exception {
    var first = input("CTB", "30", "300");
    var second = input("LIGHTSPEED", "30", "300");

    serialize(() -> ingest.record(first), () -> ingest.record(second));

    assertAgreed("30", "300");
    assertMatchesRebuild();
  }

  @Test
  void opposingBatchOrdersShareOneLockBeforeAnyCanonicalMutation() throws Exception {
    seedConflict();
    var first =
        List.of(
            input("CTB", "30", "300"),
            input("CTB", DATE.plusDays(1), "second product", "40", "400"));
    var second =
        List.of(
            input("LIGHTSPEED", DATE.plusDays(1), "second product", "40", "400"),
            input("LIGHTSPEED", "30", "300"));

    serialize(() -> ingest.recordAll(first), () -> ingest.recordAll(second));

    assertThat(resolved.findAll())
        .hasSize(2)
        .allSatisfy(row -> assertThat(row.resolutionType()).isEqualTo("agreed"));
    assertMatchesRebuild();
  }

  @Test
  void rebuildWaitsForCanonicalCommit() throws Exception {
    var first = input("CTB", "30", "300");

    serialize(() -> ingest.record(first), projector::recomputeAll);

    assertThat(row().amount()).isEqualByComparingTo("300");
    assertMatchesRebuild();
  }

  @Test
  void canonicalWriterWaitsForRebuildPublication() throws Exception {
    seedConflict();
    var correction = input("CTB", "20", "200");

    serialize(projector::recomputeAll, () -> ingest.record(correction));

    assertAgreed("20", "200");
    assertMatchesRebuild();
  }

  @Test
  void overrideValidatesSourceAfterWaitingForItsCanonicalCommit() throws Exception {
    var first = input("CTB", "30", "300");

    serialize(
        () -> ingest.record(first),
        () -> overrides.save(OWNER, "owner@example.com", DATE, PRODUCT, "CTB", "regression"));

    assertThat(row().resolutionType()).isEqualTo("override");
    assertThat(row().amount()).isEqualByComparingTo("300");
    assertMatchesRebuild();
  }

  @Test
  void ruleSaveAndDeleteReadAfterCanonicalCommit() throws Exception {
    seedConflict();
    var first = input("CTB", "30", "300");

    serialize(() -> ingest.record(first), this::saveProductRule);

    assertThat(row().resolutionType()).isEqualTo("rule");
    assertThat(row().authoritativeSource()).isEqualTo("CTB");
    assertThat(row().amount()).isEqualByComparingTo("300");
    assertMatchesRebuild();
    var id = rules.currentView("product_sales", "*").orElseThrow().id();
    var second = input("LIGHTSPEED", "30", "300");

    serialize(
        () -> ingest.record(second), () -> rules.delete(OWNER, "owner@example.com", id.toString()));

    assertAgreed("30", "300");
    assertThat(rules.currentView("product_sales", "*")).isEmpty();
    assertMatchesRebuild();
  }

  @Test
  void productRuleDoesNotWaitForUnrelatedDailySalesLock() throws Exception {
    var held = new CountDownLatch(1);
    var release = new CountDownLatch(1);
    try (var workers = Executors.newFixedThreadPool(2)) {
      var daily =
          workers.submit(
              () ->
                  transaction()
                      .executeWithoutResult(
                          status -> {
                            dailyWriteLock.acquire();
                            held.countDown();
                            await(release);
                          }));
      try {
        assertThat(held.await(15, TimeUnit.SECONDS)).isTrue();
        workers.submit(this::saveProductRule).get(10, TimeUnit.SECONDS);
      } finally {
        release.countDown();
      }
      daily.get(15, TimeUnit.SECONDS);
    }
  }

  @Test
  void deletingRuleRechecksCurrentVersionAfterWaiting() {
    saveProductRule();
    var priorId = rules.currentView("product_sales", "*").orElseThrow().id();

    assertThatThrownBy(
            () ->
                serialize(
                    this::saveProductRule,
                    () -> rules.delete(OWNER, "owner@example.com", priorId.toString())))
        .isInstanceOf(ExecutionException.class)
        .hasCauseInstanceOf(IllegalArgumentException.class);

    assertThat(rules.currentView("product_sales", "*").orElseThrow().id()).isNotEqualTo(priorId);
    assertMatchesRebuild();
  }

  @Test
  void repeatableReadWriterIsRejectedBeforeMutation() {
    var tx = transaction();
    tx.setIsolationLevel(TransactionDefinition.ISOLATION_REPEATABLE_READ);
    var observation = input("CTB", "30", "300");

    assertThatThrownBy(() -> tx.executeWithoutResult(status -> ingest.record(observation)))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("READ COMMITTED");

    assertThat(projectionSnapshot()).isEmpty();
    assertThat(jdbc.queryForObject("select count(*) from canonical_product_sales", Integer.class))
        .isZero();
  }

  private void serialize(Runnable first, Runnable second) throws Exception {
    var held = new CountDownLatch(1);
    var release = new CountDownLatch(1);
    var secondPid = new AtomicInteger();
    try (var workers = Executors.newFixedThreadPool(2)) {
      var a =
          workers.submit(
              () ->
                  transaction()
                      .executeWithoutResult(
                          status -> {
                            first.run();
                            held.countDown();
                            await(release);
                          }));
      try {
        assertThat(held.await(15, TimeUnit.SECONDS)).isTrue();
        var b =
            workers.submit(
                () ->
                    transaction()
                        .executeWithoutResult(
                            status -> {
                              secondPid.set(
                                  jdbc.queryForObject("select pg_backend_pid()", Integer.class));
                              second.run();
                            }));
        try {
          Awaitility.await()
              .atMost(Duration.ofSeconds(10))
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
        a.get(15, TimeUnit.SECONDS);
        b.get(15, TimeUnit.SECONDS);
      } finally {
        release.countDown();
      }
    }
  }

  private static void await(CountDownLatch latch) {
    try {
      if (!latch.await(15, TimeUnit.SECONDS)) throw new AssertionError("release timed out");
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new AssertionError(e);
    }
  }

  private TransactionTemplate transaction() {
    return new TransactionTemplate(transactionManager);
  }

  private void saveProductRule() {
    rules.save(
        OWNER,
        "owner@example.com",
        new ResolutionRuleService.RuleInput(
            "product_sales", "*", "priority", null, List.of("CTB")));
  }

  private void seedConflict() {
    ingest.record(input("CTB", "10", "100"));
    ingest.record(input("LIGHTSPEED", "20", "200"));
    assertThat(row().hasConflict()).isTrue();
  }

  private ResolvedProductSales row() {
    return resolved.findByTradingDateAndProductNameKey(DATE, PRODUCT).orElseThrow();
  }

  private void assertAgreed(String quantity, String amount) {
    var row = row();
    assertThat(row.resolutionType()).isEqualTo("agreed");
    assertThat(row.hasConflict()).isFalse();
    assertThat(row.quantitySold()).isEqualByComparingTo(quantity);
    assertThat(row.amount()).isEqualByComparingTo(amount);
  }

  private void assertMatchesRebuild() {
    var projection = projectionSnapshot();
    var exceptions = exceptionSnapshot();
    projector.recomputeAll();
    assertThat(projectionSnapshot()).isEqualTo(projection);
    assertThat(exceptionSnapshot()).isEqualTo(exceptions);
  }

  private List<Map<String, Object>> projectionSnapshot() {
    return jdbc.queryForList(
        "select trading_date, product_name_key, quantity_sold, amount, resolution_type, authoritative_source, has_conflict from resolved_product_sales order by trading_date, product_name_key");
  }

  private List<Map<String, Object>> exceptionSnapshot() {
    return jdbc.queryForList(
        "select trading_date, entity_key, status from reconciliation_exception where entity_type='product_sales' order by trading_date, entity_key");
  }

  private ProductSalesInput input(String source, String quantity, String amount) {
    return input(source, DATE, PRODUCT, quantity, amount);
  }

  private ProductSalesInput input(
      String source, LocalDate date, String product, String quantity, String amount) {
    return new ProductSalesInput(
        source,
        date,
        product,
        new BigDecimal(quantity),
        new BigDecimal(amount),
        null,
        rawRecord(source));
  }

  private UUID rawRecord(String source) {
    UUID runId = UUID.randomUUID();
    UUID recordId = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run (id, source_system, connector_name, status, started_at, fetched_count, persisted_count) values (?, ?, 'test', 'SUCCESS', now(), 1, 1)",
        runId,
        source);
    jdbc.update(
        "insert into raw_record (id, ingestion_run_id, source_system, fetch_method, content_type, payload_bytes, payload_sha256, payload_byte_length, fetcher_identity, fetched_at) values (?, ?, ?, 'FILE_EXPORT', 'text/csv', ?, ?, ?, 'test', now())",
        recordId,
        runId,
        source,
        new byte[] {1},
        "0".repeat(64),
        1);
    return recordId;
  }
}
