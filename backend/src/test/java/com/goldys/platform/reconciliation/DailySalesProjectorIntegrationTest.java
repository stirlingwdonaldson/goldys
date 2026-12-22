package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.canonical.CanonicalDailySalesIngest;
import com.goldys.platform.canonical.DailySalesInput;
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
class DailySalesProjectorIntegrationTest {

  private static final LocalDate SEP_13 = LocalDate.of(2026, 9, 13);
  private static final LocalDate SEP_14 = LocalDate.of(2026, 9, 14);

  @Autowired ResolutionRuleService ruleService;
  @Autowired JdbcTemplate jdbc;
  @Autowired CanonicalDailySalesIngest ingest;
  @Autowired DailySalesProjector projector;
  @Autowired ResolvedDailySalesRepository resolved;
  @Autowired ReconciliationExceptionRowRepository exceptions;

  @BeforeEach
  void clean() {
    jdbc.update("truncate table resolved_daily_sales");
    jdbc.update("truncate table reconciliation_exception");
    jdbc.update("truncate table canonical_daily_sales cascade");
  }

  @Test
  void startupReclassifiesPopulatedHistoryWithoutReplayingCanonicalFacts() {
    ingest.record(input("LIGHTSPEED", SEP_13, "110.00"));
    ingest.record(input("CTB", SEP_13, "110.00"));
    jdbc.update(
        "update canonical_daily_sales set gst_total=10,net_total=100 where source_system='LIGHTSPEED' and superseded_at is null");
    jdbc.update(
        "update canonical_daily_sales set gst_total=0,net_total=110 where source_system='CTB' and superseded_at is null");
    jdbc.update(
        "update resolved_daily_sales set resolution_type='agreed',authoritative_source='agreed',has_conflict=false,total_sales=110,gst=10,net_sales=100");
    int facts = jdbc.queryForObject("select count(*) from canonical_daily_sales", Integer.class);
    var startup =
        new StartupProjectionSeeder(
            projector,
            org.mockito.Mockito.mock(ProductSalesProjector.class),
            org.mockito.Mockito.mock(ReservationProjector.class),
            org.mockito.Mockito.mock(LabourProjector.class),
            org.mockito.Mockito.mock(StaffShiftProjector.class),
            org.mockito.Mockito.mock(InventoryProjector.class),
            org.mockito.Mockito.mock(PaymentProjector.class),
            org.mockito.Mockito.mock(DeletedSaleProjector.class),
            org.mockito.Mockito.mock(SaleItemProjector.class),
            org.mockito.Mockito.mock(RecipeProjector.class),
            org.mockito.Mockito.mock(RecipeIngredientProjector.class),
            org.mockito.Mockito.mock(RecipeDefinitionProjector.class),
            org.mockito.Mockito.mock(RecipeSectionProjector.class),
            org.mockito.Mockito.mock(ReceiptEvidenceProjector.class),
            org.mockito.Mockito.mock(ReceiptEvidenceProjectionQueue.class),
            org.mockito.Mockito.mock(DatedProjectionWorker.class));
    startup.run(new org.springframework.boot.DefaultApplicationArguments());
    var row = resolved.findById(SEP_13).orElseThrow();
    assertThat(row.hasConflict()).isTrue();
    assertThat(row.netSales()).isNull();
    assertThat(jdbc.queryForObject("select count(*) from canonical_daily_sales", Integer.class))
        .isEqualTo(facts);
    startup.run(new org.springframework.boot.DefaultApplicationArguments());
    assertThat(resolved.findById(SEP_13).orElseThrow().netSales()).isNull();
    assertThat(jdbc.queryForObject("select count(*) from canonical_daily_sales", Integer.class))
        .isEqualTo(facts);
  }

  @Test
  void agreeingSourcesResolveWithNoException() {
    ingest.record(input("LIGHTSPEED", SEP_13, "9694.80"));
    ingest.record(input("CTB", SEP_13, "9694.80"));
    projector.recompute(SEP_13);

    ResolvedDailySales row = resolved.findTopByOrderByTradingDateDesc().get();
    assertThat(row.resolutionType()).isEqualTo("agreed");
    assertThat(row.totalSales()).isEqualByComparingTo("9694.80");
    assertThat(row.hasConflict()).isFalse();
    assertThat(exceptions.findByEntityTypeOrderByTradingDateAsc("daily_sales")).isEmpty();
  }

  @Test
  void conflictingSourcesProduceAnException() {
    ingest.record(input("LIGHTSPEED", SEP_13, "27650.66"));
    ingest.record(input("CTB", SEP_13, "20990.83"));
    projector.recompute(SEP_13);

    ResolvedDailySales row = resolved.findTopByOrderByTradingDateDesc().get();
    assertThat(row.hasConflict()).isTrue();
    assertThat(row.resolutionType()).isEqualTo("conflict");
    assertThat(row.totalSales()).isNull();

    var rows = exceptions.findByEntityTypeOrderByTradingDateAsc("daily_sales");
    assertThat(rows).hasSize(1);
    assertThat(rows.get(0).status()).isEqualTo("conflict");
    assertThat(rows.get(0).tradingDate()).isEqualTo(SEP_13);
  }

  @Test
  void recomputeAllIsIdempotent() {
    ingest.record(input("LIGHTSPEED", SEP_13, "27650.66"));
    ingest.record(input("CTB", SEP_13, "20990.83"));
    exceptions.save(
        new ReconciliationExceptionRow(
            "daily_sales",
            SEP_14.toString(),
            "daily_sales",
            SEP_14,
            "conflict",
            java.time.Instant.EPOCH));
    projector.recomputeAll();
    assertThat(
            exceptions.findByEntityTypeAndEntityKeyAndTradingDate(
                "daily_sales", SEP_14.toString(), SEP_14))
        .isEmpty();
    var first = resolved.findAll();

    projector.recomputeAll();
    var second = resolved.findAll();

    assertThat(second).hasSize(first.size());
    assertThat(second)
        .usingRecursiveFieldByFieldElementComparatorIgnoringFields("resolvedAt")
        .containsExactlyInAnyOrderElementsOf(first);
  }

  @Test
  void detectedAtSurvivesRecomputeWhileOpen() throws Exception {
    ingest.record(input("LIGHTSPEED", SEP_13, "27650.66"));
    ingest.record(input("CTB", SEP_13, "20990.83"));
    projector.recompute(SEP_13);
    var first = exceptions.findByEntityTypeOrderByTradingDateAsc("daily_sales").get(0).detectedAt();

    Thread.sleep(5);
    projector.recomputeAll();
    var second =
        exceptions.findByEntityTypeOrderByTradingDateAsc("daily_sales").get(0).detectedAt();

    assertThat(second).isEqualTo(first);
  }

  @Test
  void dailyRuleChangesPreserveProductConflictAndFirstOpenTime() {
    ingest.record(input("LIGHTSPEED", SEP_13, "100"));
    ingest.record(input("CTB", SEP_13, "200"));
    var first =
        exceptions.findByEntityTypeOrderByTradingDateAsc("daily_sales").getFirst().detectedAt();
    var productFirst = java.time.Instant.parse("2026-01-01T00:00:00Z");
    exceptions.save(
        new ReconciliationExceptionRow(
            "product_sales", "chips", "product_sales", SEP_13, "conflict", productFirst));
    var owner =
        new com.goldys.platform.auth.UserRole(
            new com.goldys.platform.auth.DepartmentCode("ALL"),
            new com.goldys.platform.auth.SeniorityCode("OWNER"));
    var rule =
        ruleService.save(
            owner,
            "test@example.com",
            new ResolutionRuleService.RuleInput(
                "daily_sales", "daily_sales", "manual", null, java.util.List.of()));
    ruleService.delete(owner, "test@example.com", rule.id().toString());
    projector.recomputeAll();
    assertThat(
            exceptions.findByEntityTypeOrderByTradingDateAsc("daily_sales").getFirst().detectedAt())
        .isEqualTo(first);
    assertThat(exceptions.findByEntityTypeOrderByTradingDateAsc("product_sales"))
        .singleElement()
        .satisfies(row -> assertThat(row.detectedAt()).isEqualTo(productFirst));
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
