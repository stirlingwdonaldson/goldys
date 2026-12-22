package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.canonical.CanonicalDailySalesIngest;
import com.goldys.platform.canonical.CanonicalProductSalesIngest;
import com.goldys.platform.canonical.DailySalesInput;
import com.goldys.platform.canonical.ProductSalesInput;
import com.goldys.platform.reconciliation.DailySalesProjector;
import com.goldys.platform.reconciliation.ResolutionRuleService;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class GlobalSourceRuleIntegrationTest {
  private static final LocalDate SEP_13 = LocalDate.of(2026, 9, 13);
  private static final LocalDate SEP_14 = LocalDate.of(2026, 9, 14);
  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));

  @Autowired ReconciliationApplicationService reconciliation;
  @Autowired ResolutionRuleService rules;
  @Autowired DailySalesProjector projector;
  @Autowired CanonicalDailySalesIngest daily;
  @Autowired CanonicalProductSalesIngest products;
  @Autowired JdbcTemplate jdbc;

  @BeforeEach
  @AfterEach
  void clean() {
    jdbc.update(
        "truncate table resolved_daily_sales, reconciliation_exception, daily_sales_override, "
            + "product_sales_override, resolution_rule, canonical_daily_sales, "
            + "product_sales_contributor, canonical_product_sales cascade");
  }

  @Test
  void choosingADailyFigureGloballyClearsEveryDayAndKeepsTheReason() {
    conflictOn(SEP_13);
    conflictOn(SEP_14);
    assertThat(reconciliation.listDailyExceptions(OWNER, 0, 50).total()).isEqualTo(2);

    reconciliation.overrideDaily(OWNER, "a@b.com", SEP_13, "LIGHTSPEED", "POS is right", true);

    assertThat(reconciliation.listDailyExceptions(OWNER, 0, 50).total()).isZero();
    assertThat(total(SEP_13)).isEqualByComparingTo("110.00");
    assertThat(total(SEP_14)).isEqualByComparingTo("110.00");
    var rule = rules.currentView("daily_sales", "daily_sales").orElseThrow();
    assertThat(rule.sourcePriority()).containsExactly("LIGHTSPEED", "LIGHTSPEED_PAYMENTS", "CTB");
    assertThat(rule.flagDifferences()).isFalse();
    assertThat(reconciliation.dailyRecord(OWNER, SEP_13).fields().getFirst().overrideReason())
        .isEqualTo("POS is right");

    conflictOn(LocalDate.of(2026, 9, 15));
    assertThat(reconciliation.listDailyExceptions(OWNER, 0, 50).total()).isZero();

    reconciliation.overrideDaily(OWNER, "a@b.com", SEP_14, "CTB", null, true);
    assertThat(rules.currentView("daily_sales", "daily_sales").orElseThrow().sourcePriority())
        .containsExactly("CTB", "LIGHTSPEED", "LIGHTSPEED_PAYMENTS");
    assertThat(total(SEP_13)).isEqualByComparingTo("110.00");
    assertThat(total(SEP_14)).isEqualByComparingTo("50.00");
  }

  @Test
  void aSourceWithoutAFigureLeavesNoRuleBehind() {
    conflictOn(SEP_13);
    assertThatThrownBy(
            () ->
                reconciliation.overrideDaily(
                    OWNER, "a@b.com", SEP_13, "LIGHTSPEED_PAYMENTS", null, true))
        .isInstanceOf(IllegalArgumentException.class);
    assertThat(rules.list()).isEmpty();
    assertThat(reconciliation.listDailyExceptions(OWNER, 0, 50).total()).isEqualTo(1);
  }

  @Test
  void choosingAProductFigureGloballyCoversEveryItem() {
    for (String item : List.of("chips", "parma")) {
      products.record(product("LIGHTSPEED", item, "10", "100.00"));
      products.record(product("CTB", item, "8", "80.00"));
    }
    assertThat(reconciliation.listProductExceptions(OWNER, 0, 50).total()).isEqualTo(2);

    reconciliation.overrideProduct(OWNER, "a@b.com", SEP_13, "chips", "LIGHTSPEED", null, true);

    assertThat(reconciliation.listProductExceptions(OWNER, 0, 50).total()).isZero();
    assertThat(rules.currentView("product_sales", "*").orElseThrow().sourcePriority())
        .containsExactly("LIGHTSPEED", "CTB");
  }

  @Test
  void theMigrationQuietsTheLightspeedRuleWithoutChangingFigures() throws Exception {
    conflictOn(SEP_13);
    jdbc.update(
        "insert into resolution_rule (id, entity_type, field_key, strategy, source_priority, "
            + "agreement_tolerance, agreement_tolerance_percent, actor_email, recorded_at) "
            + "values (gen_random_uuid(), 'daily_sales', 'daily_sales', 'priority', "
            + "'[\"LIGHTSPEED\", \"LIGHTSPEED_PAYMENTS\", \"CTB\"]', 50, 1, 'owner', now())");
    projector.recomputeAll();
    assertThat(reconciliation.listDailyExceptions(OWNER, 0, 50).total()).isEqualTo(1);
    BigDecimal before = total(SEP_13);

    String migration =
        new ClassPathResource("db/migration/V165__resolution_rule_flag_differences.sql")
            .getContentAsString(StandardCharsets.UTF_8);
    jdbc.execute(migration.substring(migration.indexOf("UPDATE resolution_rule")));
    projector.recomputeAll();

    assertThat(reconciliation.listDailyExceptions(OWNER, 0, 50).total()).isZero();
    assertThat(total(SEP_13)).isEqualByComparingTo(before);
    var rule = rules.currentView("daily_sales", "daily_sales").orElseThrow();
    assertThat(rule.flagDifferences()).isFalse();
    assertThat(rule.agreementTolerancePercent()).isEqualByComparingTo("1");
  }

  private void conflictOn(LocalDate date) {
    daily.record(sales("LIGHTSPEED", date, "110.00"));
    daily.record(sales("CTB", date, "50.00"));
  }

  private BigDecimal total(LocalDate date) {
    return jdbc.queryForObject(
        "select total_sales from resolved_daily_sales where trading_date=?",
        BigDecimal.class,
        date);
  }

  private DailySalesInput sales(String source, LocalDate date, String total) {
    return new DailySalesInput(
        source, date, new BigDecimal(total), BigDecimal.ZERO, BigDecimal.ZERO, rawRecord(source));
  }

  private ProductSalesInput product(String source, String item, String quantity, String amount) {
    return new ProductSalesInput(
        source,
        SEP_13,
        item,
        new BigDecimal(quantity),
        new BigDecimal(amount),
        null,
        rawRecord(source));
  }

  private UUID rawRecord(String source) {
    UUID runId = UUID.randomUUID();
    UUID recordId = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run (id, source_system, connector_name, status, started_at, "
            + "fetched_count, persisted_count) values (?, ?, 'test', 'SUCCESS', now(), 0, 0)",
        runId,
        source);
    jdbc.update(
        "insert into raw_record (id, ingestion_run_id, source_system, fetch_method, content_type, "
            + "payload_bytes, payload_sha256, payload_byte_length, fetcher_identity, fetched_at) "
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
