package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.canonical.CanonicalLabourIngest;
import com.goldys.platform.canonical.LabourInput;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class LabourProjectorIntegrationTest {

  @Autowired JdbcTemplate jdbc;
  @Autowired CanonicalLabourIngest ingest;
  @Autowired LabourProjector projector;
  @Autowired LabourOverrideService overrides;
  @Autowired ResolvedLabourDayRepository resolved;

  @BeforeEach
  void clean() {
    jdbc.update(
        "truncate table tanda_labour_capture_withdrawal, tanda_labour_capture_member, canonical_labour_entry");
    jdbc.update("truncate table resolved_labour_day");
    jdbc.update("truncate table labour_override");
  }

  @Test
  void sumsHoursAndCostPerDepartment() {
    LocalDate d = LocalDate.of(2026, 9, 20);
    recordLabour("shift-1", "FOH", "8.00", "7.50", "200.00");
    recordLabour("shift-2", "FOH", "6.00", "6.00", "150.00");
    recordLabour("shift-3", "BOH", "7.00", "7.00", "180.00");

    projector.recompute(d);

    ResolvedLabourDay foh = row(d, "FOH");
    assertThat(foh.scheduledHours()).isEqualByComparingTo(new BigDecimal("14.00"));
    assertThat(foh.actualHours()).isEqualByComparingTo(new BigDecimal("13.50"));
    assertThat(foh.actualCost()).isEqualByComparingTo(new BigDecimal("350.00"));

    ResolvedLabourDay boh = row(d, "BOH");
    assertThat(boh.scheduledHours()).isEqualByComparingTo(new BigDecimal("7.00"));
  }

  @Test
  void overridesRejectMissingDepartmentAndKeepZeroAcrossRebuild() {
    LocalDate date = LocalDate.of(2026, 9, 20);
    var owner =
        new com.goldys.platform.auth.UserRole(
            new com.goldys.platform.auth.DepartmentCode("ALL"),
            new com.goldys.platform.auth.SeniorityCode("OWNER"));
    recordLabour("override-shift", "FOH", "8", "7", null);
    org.assertj.core.api.Assertions.assertThatThrownBy(
            () -> overrides.save(owner, "test@example.com", date, "BOH", BigDecimal.ZERO, "reason"))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("source evidence");
    overrides.save(owner, "test@example.com", date, "FOH", BigDecimal.ZERO, "counted zero");
    var incremental = row(date, "FOH");
    assertThat(incremental.actualHours()).isEqualByComparingTo("0");
    assertThat(incremental.actualCost()).isNull();
    projector.recomputeAll();
    assertThat(row(date, "FOH"))
        .usingRecursiveComparison()
        .ignoringFields("resolvedAt")
        .isEqualTo(incremental);
  }

  @Test
  void unknownCostKeepsKnownDayCostAndCountsTheIncompleteShift() {
    LocalDate d = LocalDate.of(2026, 9, 20);
    recordLabour("shift-1", "FOH", "8.00", "7.50", "200.00");
    recordLabour("shift-2", "FOH", "6.00", "6.00", null);

    projector.recompute(d);

    ResolvedLabourDay foh = row(d, "FOH");
    assertThat(foh.actualHours()).isEqualByComparingTo(new BigDecimal("13.50"));
    assertThat(foh.actualCost()).isEqualByComparingTo("200.00");
    assertThat(foh.incompleteShiftCount()).isEqualTo(1);
  }

  @Test
  void tandaSetupBeforeCoverageStartIsNotResolvedAndPaidLeaveCostCounts() {
    UUID raw = rawRecord();
    tanda(raw, "tanda:shift:1", "2026-11-22", "WORKED", "7.5", "0");
    tanda(raw, "tanda:shift:2", "2026-11-24", "WORKED", "8", "240");
    tanda(raw, "tanda:shift:3", "2026-11-24", "WORKED", null, null);
    tanda(raw, "tanda:shift:4", "2026-11-24", "LEAVE", null, "404.86");

    projector.recomputeAll();

    assertThat(
            resolved.findByTradingDateBetweenOrderByTradingDateAscDepartmentAsc(
                LocalDate.of(2026, 11, 22), LocalDate.of(2026, 11, 22)))
        .isEmpty();
    ResolvedLabourDay bar = row(LocalDate.of(2026, 11, 24), "2. Bar");
    assertThat(bar.actualHours()).isEqualByComparingTo("8");
    assertThat(bar.actualCost()).isEqualByComparingTo("644.86");
    assertThat(bar.incompleteShiftCount()).isEqualTo(1);
  }

  private void tanda(UUID raw, String ref, String date, String measure, String hours, String cost) {
    jdbc.update(
        """
        insert into canonical_labour_entry
          (id, logical_entity_id, source_system, source_record_ref, raw_record_id,
           valid_from, recorded_at, department, labour_date, actual_hours, actual_cost, measure)
        values (gen_random_uuid(), gen_random_uuid(), 'TANDA', ?, ?, now(), now(), '2. Bar',
           ?::date, ?::numeric, ?::numeric, ?)
        """,
        ref,
        raw,
        date,
        hours,
        cost,
        measure);
  }

  @Test
  void independentLegacyMeasuresPreserveMissingHours() {
    LocalDate date = LocalDate.of(2026, 11, 26);
    var roster =
        new LabourInput(
            "DEPUTY",
            "tanda:schedule:1",
            "staff-1",
            "Bar",
            date,
            new BigDecimal("8"),
            null,
            new BigDecimal("200"),
            null,
            null,
            null,
            rawRecord(),
            com.goldys.platform.canonical.LabourMeasure.ROSTER);
    var worked =
        new LabourInput(
            "DEPUTY",
            "tanda:shift:1",
            "staff-1",
            "Bar",
            date,
            null,
            new BigDecimal("7.5"),
            null,
            new BigDecimal("190"),
            null,
            null,
            rawRecord(),
            com.goldys.platform.canonical.LabourMeasure.WORKED);
    ingest.record(roster);
    ingest.record(worked);
    assertThat(row(date, "Bar").scheduledHours()).isEqualByComparingTo("8");
    assertThat(row(date, "Bar").actualHours()).isEqualByComparingTo("7.5");
    assertThat(row(date, "Bar").actualCost()).isEqualByComparingTo("190");
    assertThat(row(date, "Bar").authoritativeSource()).isEqualTo("DEPUTY");
    ingest.record(
        new LabourInput(
            "DEPUTY",
            "tanda:shift:1",
            "staff-1",
            "Bar",
            date,
            null,
            null,
            null,
            null,
            null,
            null,
            rawRecord(),
            com.goldys.platform.canonical.LabourMeasure.WORKED));
    assertThat(row(date, "Bar").actualHours()).isNull();
    assertThat(row(date, "Bar").actualCost()).isNull();
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_labour_entry where source_system='DEPUTY' and superseded_at is not null",
                Integer.class))
        .isEqualTo(1);
  }

  @Test
  void rebuildPagesDatesAndAllowsMoreThanFiftyThousandFactsAcrossHistory() {
    seedHistory(50115, 257);
    projector.recomputeAll();
    assertThat(resolved.count()).isEqualTo(257);
    assertThat(row(LocalDate.of(2020, 1, 1), "History").actualHours()).isEqualByComparingTo("195");
    assertThat(row(LocalDate.of(2020, 1, 1).plusDays(256), "History").actualHours())
        .isEqualByComparingTo("195");
  }

  @Test
  void oversizedSingleDateRollsBackEntireRebuild() {
    recordLabour("prior", "FOH", "8", "7", "200");
    seedHistory(50001, 1);
    org.assertj.core.api.Assertions.assertThatThrownBy(projector::recomputeAll)
        .hasMessageContaining("exceeds 50000");
    assertThat(resolved.count()).isEqualTo(1);
    assertThat(row(LocalDate.of(2026, 9, 20), "FOH").actualHours()).isEqualByComparingTo("7");
  }

  private void seedHistory(int facts, int days) {
    jdbc.update(
        """
        insert into canonical_labour_entry
          (id, logical_entity_id, source_system, source_record_ref, raw_record_id,
           valid_from, recorded_at, department, labour_date, actual_hours, measure)
        select gen_random_uuid(), gen_random_uuid(), 'DEPUTY', 'history-' || n, ?,
           now(), now(), 'History', date '2020-01-01' + (n % ?), 1, 'WORKED'
        from generate_series(0, ? - 1) n
        """,
        rawRecord(), days, facts);
  }

  private ResolvedLabourDay row(LocalDate date, String department) {
    List<ResolvedLabourDay> rows =
        resolved.findByTradingDateBetweenOrderByTradingDateAscDepartmentAsc(date, date);
    return rows.stream().filter(r -> r.department().equals(department)).findFirst().orElseThrow();
  }

  private void recordLabour(
      String ref, String department, String scheduled, String actual, String cost) {
    ingest.record(
        new LabourInput(
            "DEPUTY",
            ref,
            "staff-1",
            department,
            LocalDate.of(2026, 9, 20),
            new BigDecimal(scheduled),
            new BigDecimal(actual),
            null,
            cost == null ? null : new BigDecimal(cost),
            Instant.parse("2026-09-20T02:00:00Z"),
            Instant.parse("2026-09-20T08:00:00Z"),
            rawRecord()));
  }

  private UUID rawRecord() {
    UUID runId = UUID.randomUUID();
    UUID recordId = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run (id, source_system, connector_name, status, started_at, fetched_count, persisted_count) "
            + "values (?, 'DEPUTY', 'test', 'SUCCESS', now(), 1, 1)",
        runId);
    jdbc.update(
        "insert into raw_record (id, ingestion_run_id, source_system, fetch_method, content_type, payload_bytes, payload_sha256, payload_byte_length, fetcher_identity, fetched_at) "
            + "values (?, ?, 'DEPUTY', 'API', 'application/json', ?, ?, ?, 'test', now())",
        recordId,
        runId,
        new byte[] {1},
        "0".repeat(64),
        1);
    return recordId;
  }
}
