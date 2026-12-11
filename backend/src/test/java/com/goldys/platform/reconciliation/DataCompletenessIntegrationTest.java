package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.goldys.platform.application.DataCompletenessService;
import com.goldys.platform.auth.AccessDeniedException;
import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.DataCompleteness;
import com.goldys.platform.semantic.DataCompleteness.DayStatus;
import com.goldys.platform.semantic.DataCompleteness.SourceDay;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class DataCompletenessIntegrationTest {
  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  private static final UserRole MANAGER =
      new UserRole(new DepartmentCode("FOH"), new SeniorityCode("MANAGER"));
  private static final ZoneId ZONE = ZoneId.of("Australia/Melbourne");
  private static final LocalDate D1 = LocalDate.of(1998, 3, 1);
  private static final LocalDate D2 = LocalDate.of(1998, 3, 2);
  private static final LocalDate D3 = LocalDate.of(1998, 3, 3);

  @Autowired JdbcTemplate jdbc;
  @Autowired DataCompletenessService service;

  @Test
  void reportsLandedPublishedHeldFailedRecoveredAndMissingPerSourceDay() {
    UUID heldRun = run(D1, "SUCCESS");
    UUID raw = raw(heldRun);
    sales(D1, "LIGHTSPEED", "1000.00", raw);
    sales(D1, "CTB", "1200.00", raw);
    failure(heldRun, "RECEIPT_EVIDENCE_UNVERIFIED", true);
    failure(heldRun, "SOURCE_COVERAGE_UNVERIFIED", true);
    UUID recoveredRun = run(D1, "FAILED");
    failure(recoveredRun, "RUN_INTERRUPTED", false);
    jdbc.update(
        "insert into ingestion_incident_resolution(failed_run_id,recovery_run_id,basis,automatic,recorded_at) values (?,?,'COVERAGE',true,now())",
        recoveredRun,
        heldRun);
    UUID failedRun = run(D2, "FAILED");
    failure(failedRun, "PROCESSING_PARSED_FAILED", false);

    DataCompleteness result = service.completeness(OWNER, D1, D3);

    SourceDay d1 = day(result, D1);
    assertThat(d1.status()).isEqualTo(DayStatus.NEEDS_REVIEW);
    assertThat(d1.runs()).isEqualTo(2);
    assertThat(d1.landed()).isEqualTo(1);
    assertThat(d1.recoveredFailures()).isEqualTo(1);
    assertThat(d1.held())
        .singleElement()
        .satisfies(
            h -> {
              assertThat(h.type()).isEqualTo("SOURCE_COVERAGE_UNVERIFIED");
              assertThat(h.failureClass()).isEqualTo("NEEDS_REVIEW");
              assertThat(h.latestRunId()).isEqualTo(heldRun);
            });
    assertThat(d1.published())
        .filteredOn(p -> p.dataset().equals("daily-sales"))
        .singleElement()
        .satisfies(p -> assertThat(p.records()).isEqualTo(1));

    SourceDay d2 = day(result, D2);
    assertThat(d2.status()).isEqualTo(DayStatus.FAILED);
    assertThat(d2.failed())
        .singleElement()
        .satisfies(
            f -> {
              assertThat(f.failureClass()).isEqualTo("RECOVERABLE");
              assertThat(f.latestRunId()).isEqualTo(failedRun);
            });

    assertThat(day(result, D3).status()).isEqualTo(DayStatus.MISSING);

    assertThat(result.salesAgreement())
        .singleElement()
        .satisfies(
            a -> {
              assertThat(a.date()).isEqualTo(D1);
              assertThat(a.difference()).isEqualByComparingTo("-200");
              assertThat(a.conflict()).isTrue();
            });
    assertThat(result.sources())
        .extracting(DataCompleteness.SourceFreshness::source)
        .containsExactly("LIGHTSPEED", "CTB", "TANDA", "OPENTABLE");
  }

  @Test
  void isOwnerOnlyAndRejectsAnOverlongWindow() {
    assertThatThrownBy(() -> service.completeness(MANAGER, D1, D3))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> service.completeness(OWNER, D1, D1.plusDays(200)))
        .isInstanceOf(IllegalArgumentException.class);
  }

  private UUID run(LocalDate day, String status) {
    UUID id = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,completed_at,fetched_count,persisted_count) values (?,'LIGHTSPEED','completeness-test',?,?,?,1,1)",
        id,
        status,
        noon(day),
        noon(day));
    return id;
  }

  private UUID raw(UUID run) {
    UUID id = UUID.randomUUID();
    jdbc.update(
        "insert into raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,fetcher_identity,fetched_at) values (?,?,'LIGHTSPEED','API','text/csv',?,?,1,'completeness-test',now())",
        id,
        run,
        new byte[] {1},
        "0".repeat(64));
    return id;
  }

  private void sales(LocalDate day, String source, String total, UUID raw) {
    jdbc.update(
        "insert into canonical_daily_sales(id,logical_entity_id,trading_date,source_system,source_record_ref,raw_record_id,total_sales,gst_total,net_total,valid_from,recorded_at) values (?,?,?,?,'completeness',?,?,0,0,now(),now())",
        UUID.randomUUID(),
        UUID.randomUUID(),
        day,
        source,
        raw,
        new BigDecimal(total));
  }

  private void failure(UUID run, String type, boolean note) {
    jdbc.update(
        "insert into ingestion_failure(id,ingestion_run_id,source_system,failure_type,detail,occurred_at,note) values (?,?,'LIGHTSPEED',?,'test',now(),?)",
        UUID.randomUUID(),
        run,
        type,
        note);
  }

  private static Timestamp noon(LocalDate day) {
    return Timestamp.from(day.atTime(12, 0).atZone(ZONE).toInstant());
  }

  private static SourceDay day(DataCompleteness result, LocalDate date) {
    return result.days().stream()
        .filter(d -> d.source().equals("LIGHTSPEED") && d.date().equals(date))
        .findFirst()
        .orElseThrow();
  }
}
