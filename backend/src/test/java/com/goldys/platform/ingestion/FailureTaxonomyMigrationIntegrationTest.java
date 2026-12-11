package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.support.PostgresContainerConfiguration;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class FailureTaxonomyMigrationIntegrationTest {
  @Autowired JdbcTemplate jdbc;
  @Autowired PlatformTransactionManager transactions;

  @Test
  void v144TurnsLatentHoldFailuresIntoNotesAndClearsTheirRunStatus() throws Exception {
    UUID held = run("PARTIAL", 2);
    failure(held, "TANDA_PUBLICATION_HELD", false);
    UUID mixed = run("PARTIAL", 2);
    failure(mixed, "CTB_REVENUE_CAPTURE_HELD", false);
    failure(mixed, "CONNECTOR_FETCH_FAILED", false);

    replay("V144__failure_taxonomy_notes_and_evidence_closure.sql", true);

    assertThat(status(held)).isEqualTo("SUCCESS");
    assertThat(status(mixed)).isEqualTo("PARTIAL");
    assertThat(
            jdbc.queryForObject(
                "select bool_and(note) from ingestion_failure where ingestion_run_id=? and failure_type like '%_HELD'",
                Boolean.class, mixed))
        .isTrue();
  }

  @Test
  void v145GivesSuccessfulRunsWithAnUnrepairedFailedStageAFailure() throws Exception {
    UUID unrepaired = run("SUCCESS", 1);
    stage(unrepaired, "PARSED", "FAILED", 0);
    UUID repaired = run("SUCCESS", 1);
    stage(repaired, "PARSED", "FAILED", 0);
    stage(repaired, "PARSED", "SUCCESS", 5);
    UUID clean = run("SUCCESS", 1);
    stage(clean, "CANONICALIZED", "SUCCESS", 0);

    replay("V145__runs_completed_with_failed_stages.sql", false);

    assertThat(status(unrepaired)).isEqualTo("PARTIAL");
    assertThat(
            jdbc.queryForList(
                "select failure_type from ingestion_failure where ingestion_run_id=?",
                String.class,
                unrepaired))
        .containsExactly("PROCESSING_PARSED_FAILED");
    assertThat(status(repaired)).isEqualTo("SUCCESS");
    assertThat(status(clean)).isEqualTo("SUCCESS");
  }

  @Test
  void v145LeavesV142HoldCompanionRunsSuccessful() throws Exception {
    UUID revisionHold = run("SUCCESS", 1);
    stage(revisionHold, "CANONICALIZED", "FAILED", 0);
    failure(revisionHold, "PROCESSING_CANONICALIZED_FAILED", true);
    failure(revisionHold, "INVOICE_REVISION_WITHHELD", true);
    UUID identityHold = run("NO_NEW_DATA", 0);
    stage(identityHold, "CANONICALIZED", "FAILED", 0);
    failure(identityHold, "PROCESSING_CANONICALIZED_FAILED", true);
    failure(identityHold, "INVOICE_IDENTITY_WITHHELD", true);
    UUID heldElsewhere = run("SUCCESS", 1);
    stage(heldElsewhere, "PARSED", "FAILED", 0);
    failure(heldElsewhere, "INVENTORY_PARENT_CAPTURE_HELD", true);

    replay("V145__runs_completed_with_failed_stages.sql", false);

    assertThat(status(revisionHold)).isEqualTo("SUCCESS");
    assertThat(status(identityHold)).isEqualTo("NO_NEW_DATA");
    assertThat(status(heldElsewhere)).isEqualTo("SUCCESS");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_failure where not note and ingestion_run_id in (?,?,?)",
                Integer.class,
                revisionHold,
                identityHold,
                heldElsewhere))
        .isZero();
  }

  private void replay(String migration, boolean onlyDataStatements) throws Exception {
    String sql =
        new ClassPathResource("db/migration/" + migration)
            .getContentAsString(StandardCharsets.UTF_8);
    String replayable = onlyDataStatements ? sql.substring(0, sql.indexOf("ALTER TABLE")) : sql;
    new TransactionTemplate(transactions).executeWithoutResult(status -> jdbc.execute(replayable));
  }

  private UUID run(String status, int persisted) {
    UUID id = UUID.randomUUID();
    jdbc.update(
        """
        insert into ingestion_run(id,source_system,connector_name,status,started_at,completed_at,
          fetched_count,persisted_count)
        values (?,'MIGRATION_TEST','migration-test',?,?,?,?,?)
        """,
        id,
        status,
        Timestamp.from(Instant.parse("2097-01-01T00:00:00Z")),
        Timestamp.from(Instant.parse("2097-01-01T00:01:00Z")),
        persisted,
        persisted);
    return id;
  }

  private void failure(UUID run, String type, boolean note) {
    jdbc.update(
        "insert into ingestion_failure(id,ingestion_run_id,source_system,failure_type,detail,occurred_at,note) values (?,?,'MIGRATION_TEST',?,'test',now(),?)",
        UUID.randomUUID(),
        run,
        type,
        note);
  }

  private void stage(UUID run, String stage, String outcome, int seconds) {
    jdbc.update(
        "insert into ingestion_stage(id,ingestion_run_id,source_system,dataset,stage,outcome,occurred_at) values (?,?,'MIGRATION_TEST','migration-test',?,?,?)",
        UUID.randomUUID(),
        run,
        stage,
        outcome,
        Timestamp.from(Instant.parse("2097-01-01T00:00:00Z").plusSeconds(seconds)));
  }

  private String status(UUID run) {
    return jdbc.queryForObject("select status from ingestion_run where id=?", String.class, run);
  }
}
