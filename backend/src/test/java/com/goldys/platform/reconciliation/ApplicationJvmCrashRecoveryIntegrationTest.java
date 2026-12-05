package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.support.ApplicationCrashChild;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.DriverManager;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;

class ApplicationJvmCrashRecoveryIntegrationTest {
  @TempDir Path directory;

  @Test
  void abruptApplicationDeathRetainsCommittedHistoryAndRestartDrainsPendingWork() throws Exception {
    try (var postgres =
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
                "full_page_writes=on")) {
      postgres.start();
      var jdbc =
          new JdbcTemplate(
              new DriverManagerDataSource(
                  postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword()));
      var settings =
          jdbc.queryForMap(
              "SELECT current_setting('server_version') AS server_version,current_setting('fsync') AS fsync,current_setting('synchronous_commit') AS synchronous_commit,current_setting('full_page_writes') AS full_page_writes");
      assertThat(settings)
          .containsEntry("fsync", "on")
          .containsEntry("synchronous_commit", "on")
          .containsEntry("full_page_writes", "on");
      System.out.println("isolated_application_crash_database_settings=" + settings);
      Path firstLog = directory.resolve("first-child.log");
      Process first = launch(postgres, firstLog);
      Process restarted = null;
      try {
        await(first, firstLog, "CRASH_PROBE_READY");
        var databaseStarted =
            jdbc.queryForObject("SELECT pg_postmaster_start_time()::text", String.class);
        try (var held =
            DriverManager.getConnection(
                postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())) {
          held.createStatement()
              .execute("SELECT pg_advisory_lock(hashtextextended('dated-projection:PAYMENTS',0))");
          command(first, "WRITE");
          await(first, firstLog, "CRASH_PROBE_COMMITTED_AND_HELD");
          var raw =
              jdbc.queryForList(
                  "SELECT jsonb_build_array(id,payload_sha256,payload_byte_length,encode(payload_bytes,'hex'))::text FROM raw_record ORDER BY id",
                  String.class);
          var history =
              jdbc.queryForList(
                  "SELECT to_jsonb(p)::text FROM canonical_payment p ORDER BY id", String.class);
          var pending =
              jdbc.queryForMap(
                  "SELECT * FROM dated_projection_state WHERE projection_kind='PAYMENTS'");
          assertThat(raw).hasSize(2);
          assertThat(history).hasSize(2);
          assertThat(
                  jdbc.queryForObject(
                      "SELECT count(*) FROM canonical_payment WHERE superseded_at IS NOT NULL",
                      Long.class))
              .isEqualTo(0);
          assertThat((Long) pending.get("requested_generation"))
              .isGreaterThan((Long) pending.get("published_generation"));
          assertThat(first.pid()).isNotEqualTo(ProcessHandle.current().pid());
          first.destroyForcibly();
          assertThat(first.waitFor(10, TimeUnit.SECONDS)).isTrue();
          assertThat(first.exitValue()).isNotZero();
          assertThat(postgres.isRunning()).isTrue();
          assertThat(jdbc.queryForObject("SELECT pg_postmaster_start_time()::text", String.class))
              .isEqualTo(databaseStarted);
          assertThat(
                  jdbc.queryForList(
                      "SELECT jsonb_build_array(id,payload_sha256,payload_byte_length,encode(payload_bytes,'hex'))::text FROM raw_record ORDER BY id",
                      String.class))
              .isEqualTo(raw);
          assertThat(
                  jdbc.queryForList(
                      "SELECT to_jsonb(p)::text FROM canonical_payment p ORDER BY id",
                      String.class))
              .isEqualTo(history);
          assertThat(
                  jdbc.queryForMap(
                      "SELECT * FROM dated_projection_state WHERE projection_kind='PAYMENTS'"))
              .isEqualTo(pending);
          held.createStatement()
              .execute(
                  "SELECT pg_advisory_unlock(hashtextextended('dated-projection:PAYMENTS',0))");
          Path restartLog = directory.resolve("restarted-child.log");
          restarted = launch(postgres, restartLog);
          await(restarted, restartLog, "CRASH_PROBE_READY");
          command(restarted, "REPORT");
          await(restarted, restartLog, "CRASH_PROBE_AUTHORIZED_120_AND_STAFF_DENIED");
          assertThat(
                  jdbc.queryForObject(
                      "SELECT requested_generation=published_generation AND first_pending_at IS NULL FROM dated_projection_state WHERE projection_kind='PAYMENTS'",
                      Boolean.class))
              .isTrue();
          assertThat(
                  jdbc.queryForList(
                      "SELECT to_jsonb(p)::text FROM canonical_payment p ORDER BY id",
                      String.class))
              .isEqualTo(history);
          assertThat(
                  jdbc.queryForList(
                      "SELECT jsonb_build_array(id,payload_sha256,payload_byte_length,encode(payload_bytes,'hex'))::text FROM raw_record ORDER BY id",
                      String.class))
              .isEqualTo(raw);
          assertThat(jdbc.queryForObject("SELECT pg_postmaster_start_time()::text", String.class))
              .isEqualTo(databaseStarted);
          System.out.println(
              "isolated_application_jvm_sigkill=true;database_restarted=false;committed_raw=2;canonical_versions=2;pending_retained=true;restart_drained=true;owner_value=120;staff_denied=true");
        }
      } finally {
        stopOwned(first);
        stopOwned(restarted);
      }
    }
  }

  private Process launch(PostgreSQLContainer<?> postgres, Path log) throws Exception {
    Path classes = directory.resolve("child-classes");
    String resource = ApplicationCrashChild.class.getName().replace('.', '/') + ".class";
    Path target = classes.resolve(resource);
    Files.createDirectories(target.getParent());
    try (var compiled =
        ApplicationCrashChild.class.getClassLoader().getResourceAsStream(resource)) {
      Files.copy(
          java.util.Objects.requireNonNull(compiled),
          target,
          java.nio.file.StandardCopyOption.REPLACE_EXISTING);
    }
    var arguments =
        new ArrayList<String>(
            List.of(
                Path.of(System.getProperty("java.home"), "bin", "java").toString(),
                "-Xmx384m",
                "-cp",
                classes + File.pathSeparator + System.getProperty("goldys.main.runtime-classpath"),
                ApplicationCrashChild.class.getName(),
                "--spring.datasource.url=" + postgres.getJdbcUrl(),
                "--spring.datasource.username=" + postgres.getUsername(),
                "--spring.datasource.password=" + postgres.getPassword(),
                "--server.port=0",
                "--server.address=127.0.0.1",
                "--spring.main.banner-mode=off",
                "--logging.level.root=WARN",
                "--spring.ai.model.chat=none"));
    for (String disabled :
        List.of(
            "app.scheduling.ctb.enabled",
            "ctb.sftp.enabled",
            "tanda.sync-enabled",
            "ctb.recipes.enabled",
            "ctb.recipes.replay",
            "opentable.api-enabled",
            "app.ctb-detail-backfill",
            "app.lightspeed-backfill",
            "app.lightspeed-daily-sales-derivation",
            "app.lightspeed-sale-items-recovery.enabled",
            "app.lightspeed-sale-items-replay",
            "app.lightspeed-payments-replay",
            "app.opentable-reviews-canonicalize",
            "app.recipe-cost-canonicalize",
            "app.invoice-logical-id-backfill",
            "app.recipe-ingredients-canonicalize",
            "app.ctb-invoice-pdf-link-backfill",
            "app.source-product-sale-fact-backfill",
            "app.ctb-invoice-reenrich",
            "app.stock-wastage-canonicalize",
            "app.ctb-invoice-gap-recovery",
            "forecasting.timesfm.enabled",
            "classification.embedding.enabled",
            "classification.jev.enabled",
            "classification.naming.enabled")) arguments.add("--" + disabled + "=false");
    var process =
        new ProcessBuilder(arguments)
            .directory(directory.toFile())
            .redirectErrorStream(true)
            .redirectOutput(log.toFile());
    process.environment().clear();
    assertThat(process.environment()).isEmpty();
    return process.start();
  }

  private void command(Process process, String command) throws Exception {
    process.getOutputStream().write((command + "\n").getBytes(StandardCharsets.UTF_8));
    process.getOutputStream().flush();
  }

  private void await(Process process, Path log, String marker) throws Exception {
    long deadline = System.nanoTime() + Duration.ofSeconds(75).toNanos();
    while (System.nanoTime() < deadline) {
      String output = Files.exists(log) ? Files.readString(log) : "";
      if (output.contains(marker)) return;
      if (!process.isAlive())
        throw new AssertionError("Isolated child exited before " + marker + ": " + output);
      Thread.sleep(100);
    }
    throw new AssertionError(
        "Isolated child did not reach " + marker + ": " + Files.readString(log));
  }

  private void stopOwned(Process process) throws Exception {
    if (process == null || !process.isAlive()) return;
    process.getOutputStream().close();
    if (!process.waitFor(10, TimeUnit.SECONDS)) {
      process.destroyForcibly();
      assertThat(process.waitFor(10, TimeUnit.SECONDS)).isTrue();
    }
  }
}
