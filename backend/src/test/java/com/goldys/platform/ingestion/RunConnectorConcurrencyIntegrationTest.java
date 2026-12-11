package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.ingestion.port.IngestionSink;
import com.goldys.platform.ingestion.port.SourceConnector;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import({PostgresContainerConfiguration.class, RunConnectorConcurrencyIntegrationTest.Stub.class})
class RunConnectorConcurrencyIntegrationTest {

  private static final String SOURCE = "TEST";

  @Autowired IngestionService ingestion;
  @Autowired JdbcTemplate jdbc;

  @TestConfiguration(proxyBeanMethods = false)
  static class Stub {
    @Bean
    SourceConnector testConnector() {
      return new SourceConnector() {
        @Override
        public String sourceSystem() {
          return SOURCE;
        }

        @Override
        public String connectorName() {
          return "test-connector";
        }

        @Override
        public void fetch(String watermark, IngestionSink sink) {
          try {
            Thread.sleep(2000);
          } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
          }
        }
      };
    }
  }

  @BeforeEach
  void clean() {
    jdbc.update(
        "delete from ingestion_failure where ingestion_run_id in (select id from ingestion_run where source_system = ?)",
        SOURCE);
    jdbc.update("delete from ingestion_run where source_system = ?", SOURCE);
  }

  @Test
  void olderRunningPullCannotBeMaskedByNewerCompletedPoll() {
    var active = java.util.UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,?,'test-connector','RUNNING',now()-interval '30 minutes',0,0)",
        active,
        SOURCE);
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,completed_at,fetched_count,persisted_count) values (?,?,'ctb-sftp','NO_NEW_DATA',now(),now(),0,0)",
        java.util.UUID.randomUUID(),
        SOURCE);
    var result = ingestion.runConnector(SOURCE);
    assertThat(result.status()).isEqualTo("RUNNING");
    assertThat(result.connectorName()).isEqualTo("test-connector");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_run where source_system=?", Long.class, SOURCE))
        .isEqualTo(2);
  }

  @Test
  void runStuckPastTheCeilingIsClosedAndANewRunStarts() {
    var stuck = java.util.UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,?,'test-connector','RUNNING',now()-interval '2 days',0,0)",
        stuck,
        SOURCE);
    var result = ingestion.runConnector(SOURCE);
    assertThat(result.evidence().runId()).isNotEqualTo(stuck);
    assertThat(
            jdbc.queryForObject(
                "select failure_type from ingestion_failure where ingestion_run_id=?",
                String.class,
                stuck))
        .isEqualTo("RUN_TIMED_OUT");
    assertThat(
            jdbc.queryForObject("select status from ingestion_run where id=?", String.class, stuck))
        .isEqualTo("FAILED");
  }

  @Test
  void runningPollDoesNotBlockTheActualPull() throws Exception {
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,?,'ctb-sftp','RUNNING',now(),0,0)",
        java.util.UUID.randomUUID(),
        SOURCE);
    var complete = new java.util.concurrent.CountDownLatch(1);
    assertThat(ingestion.runConnector(SOURCE, ignored -> complete.countDown()).connectorName())
        .isEqualTo("test-connector");
    assertThat(complete.await(10, java.util.concurrent.TimeUnit.SECONDS)).isTrue();
  }

  @Test
  void concurrentRunConnectorStartsExactlyOneRun() throws Exception {
    int threads = 8;
    ExecutorService pool = Executors.newFixedThreadPool(threads);
    CyclicBarrier barrier = new CyclicBarrier(threads);
    List<Future<IngestionRunSummary>> futures = new ArrayList<>();
    for (int i = 0; i < threads; i++) {
      futures.add(
          pool.submit(
              () -> {
                barrier.await();
                return ingestion.runConnector(SOURCE);
              }));
    }
    for (Future<IngestionRunSummary> future : futures) {
      future.get();
    }
    pool.shutdown();

    Integer count =
        jdbc.queryForObject(
            "select count(*) from ingestion_run where source_system = ?", Integer.class, SOURCE);
    assertThat(count).isEqualTo(1);
  }
}
