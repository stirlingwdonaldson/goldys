package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class IngestionRunHistoryIntegrationTest {
  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));

  @Autowired IngestionRunHistoryService history;
  @Autowired JdbcTemplate jdbc;

  @Test
  void filtersRunsBeforeApplyingTheRecentRunLimit() {
    String connector = "outcome-drill-" + UUID.randomUUID();
    UUID failed = insertRun(connector, "FAILED", 3);
    for (int i = 0; i < 105; i++) insertRun(connector, "SUCCESS", 1);
    var filtered = history.history(OWNER, 7, "FAILED");
    assertThat(filtered.recentRuns()).extracting(IngestionRunHistory.Run::runId).contains(failed);
    assertThat(filtered.recentRuns()).allMatch(run -> run.status().equals("FAILED"));
    org.assertj.core.api.Assertions.assertThatThrownBy(
            () -> history.history(OWNER, 7, "FAILED' OR 1=1"))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void aggregatesOutcomesDatasetsAndFailureScopesForTheWindow() {
    String connector = "history-" + UUID.randomUUID();
    String waste = "history-waste-" + UUID.randomUUID();
    String stocktake = "history-stocktake-" + UUID.randomUUID();
    UUID success = insertRun(connector, "SUCCESS", 3);
    UUID partial = insertRun(connector, "PARTIAL", 2);
    UUID failed = insertRun(connector, "FAILED", 1);
    insertRaw(success, waste);
    insertRaw(success, stocktake);
    insertRaw(partial, stocktake);
    insertFailure(
        partial,
        "CONNECTOR_SCHEMA_MISMATCH",
        waste,
        "{\"scope\":\""
            + waste
            + "\",\"failureType\":\"CONNECTOR_SCHEMA_MISMATCH\",\"retainedRawIds\":[]}");
    insertFailure(
        failed,
        "CONNECTOR_FETCH_FAILED",
        stocktake,
        "{\"scope\":\""
            + stocktake
            + "\",\"failureType\":\"CONNECTOR_FETCH_FAILED\",\"retainedRawIds\":[]}");

    IngestionRunHistory result = history.history(OWNER, 7);

    assertThat(result.connectors())
        .filteredOn(c -> c.connectorName().equals(connector))
        .singleElement()
        .satisfies(
            c -> {
              assertThat(c.total()).isEqualTo(3);
              assertThat(c.success()).isEqualTo(1);
              assertThat(c.partial()).isEqualTo(1);
              assertThat(c.failed()).isEqualTo(1);
              assertThat(c.lastFailureAt()).isNotNull();
              assertThat(c.meanFailureDurationSeconds()).isNotNull();
            });
    assertThat(result.datasets())
        .filteredOn(d -> d.connectorName().equals(connector))
        .anySatisfy(
            d -> {
              assertThat(d.dataset()).isEqualTo(stocktake);
              assertThat(d.observedRuns()).isEqualTo(2);
              assertThat(d.failedRuns()).isEqualTo(1);
            })
        .anySatisfy(
            d -> {
              assertThat(d.dataset()).isEqualTo(waste);
              assertThat(d.observedRuns()).isEqualTo(1);
              assertThat(d.failedRuns()).isEqualTo(1);
            });
    assertThat(result.failureCauses())
        .filteredOn(f -> f.connectorName().equals(connector))
        .extracting(IngestionRunHistory.FailureCause::count)
        .contains(1L, 1L);
  }

  @Test
  void sourceDailyBucketsRunsByVenueDateNotUtcDate() {
    Instant started =
        Instant.now()
            .minus(3, ChronoUnit.DAYS)
            .truncatedTo(ChronoUnit.DAYS)
            .plusSeconds(14 * 3600 + 1800);
    String utcDate = started.atZone(ZoneOffset.UTC).toLocalDate().toString();
    String venueDate = started.atZone(ZoneId.of("Australia/Melbourne")).toLocalDate().toString();
    assertThat(venueDate).isNotEqualTo(utcDate);
    var before = history.history(OWNER, 7).sourceDaily();

    insertRun("CTB", "history-zone-" + UUID.randomUUID(), "FAILED", started);

    var after = history.history(OWNER, 7).sourceDaily();
    assertThat(after.zone()).isEqualTo("Australia/Melbourne");
    assertThat(failedOn(after, venueDate)).isEqualTo(failedOn(before, venueDate) + 1);
    assertThat(failedOn(after, utcDate)).isEqualTo(failedOn(before, utcDate));
    assertThat(after.firstDate()).isLessThan(venueDate);
    assertThat(after.lastDate()).isGreaterThan(venueDate);
  }

  private static long failedOn(IngestionRunHistory.SourceDaily daily, String date) {
    return daily.days().stream()
        .filter(day -> day.source().equals("CTB") && day.date().equals(date))
        .mapToLong(IngestionRunHistory.SourceDay::failed)
        .sum();
  }

  @Test
  void companionScopeRunsStayOutOfRunHistory() {
    UUID companion = insertRun("LIGHTSPEED", "lightspeed-receipt-mapping-scope", "PARTIAL", 2);
    jdbc.update(
        "insert into ingestion_failure(id,ingestion_run_id,source_system,failure_type,detail,occurred_at) values (?,?,'LIGHTSPEED','RECEIPT_EVIDENCE_UNVERIFIED','companion',now())",
        UUID.randomUUID(),
        companion);

    IngestionRunHistory result = history.history(OWNER, 7);

    assertThat(result.connectors())
        .noneMatch(c -> c.connectorName().equals("lightspeed-receipt-mapping-scope"));
    assertThat(result.recentRuns()).noneMatch(r -> r.runId().equals(companion));
    assertThat(result.recentFailures()).noneMatch(f -> f.runId().equals(companion));
    assertThat(result.failureCauses())
        .noneMatch(f -> f.connectorName().equals("lightspeed-receipt-mapping-scope"));
  }

  @Test
  void nonOwnerCannotReadRunHistory() {
    var staff = new UserRole(new DepartmentCode("FOH"), new SeniorityCode("STAFF"));
    org.assertj.core.api.Assertions.assertThatThrownBy(() -> history.history(staff, 7))
        .isInstanceOf(com.goldys.platform.auth.AccessDeniedException.class);
  }

  @Test
  void rejectsAnUnboundedWindow() {
    org.assertj.core.api.Assertions.assertThatThrownBy(() -> history.history(OWNER, 0))
        .isInstanceOf(IllegalArgumentException.class);
    org.assertj.core.api.Assertions.assertThatThrownBy(
            () -> history.history(OWNER, IngestionRunHistoryService.MAX_DAYS + 1))
        .isInstanceOf(IllegalArgumentException.class);
  }

  private UUID insertRun(String connector, String status, int secondsAgo) {
    return insertRun("CTB", connector, status, secondsAgo);
  }

  private UUID insertRun(String source, String connector, String status, int secondsAgo) {
    return insertRun(source, connector, status, Instant.now().minusSeconds(secondsAgo));
  }

  private UUID insertRun(String source, String connector, String status, Instant started) {
    UUID id = UUID.randomUUID();
    Instant completed = started.plusSeconds(360L);
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,completed_at,fetched_count,persisted_count,failure_summary) values (?,?,?,?,?,?,?,?,?)",
        id,
        source,
        connector,
        status,
        Timestamp.from(started),
        Timestamp.from(completed),
        status.equals("FAILED") ? 0 : 2,
        status.equals("FAILED") ? 0 : 2,
        status.equals("SUCCESS") ? null : "1 failure(s) recorded");
    return id;
  }

  private void insertRaw(UUID runId, String dataset) {
    jdbc.update(
        "insert into raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,character_encoding,fetcher_identity,fetched_at) values (?,?, 'CTB','API','application/json',decode('00','hex'),repeat('a',64),1,'UTF-8',?,now())",
        UUID.randomUUID(),
        runId,
        dataset);
  }

  private void insertFailure(UUID runId, String failureType, String dataset, String scopeJson) {
    jdbc.update(
        "insert into ingestion_failure(id,ingestion_run_id,source_system,failure_type,detail,occurred_at,failure_scopes) values (?,?, 'CTB',?,?,now(),?::jsonb)",
        UUID.randomUUID(),
        runId,
        failureType,
        "Failure scoped to " + dataset,
        "[" + scopeJson + "]");
  }
}
