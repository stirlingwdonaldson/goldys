package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.AdditionalAnswers.delegatesTo;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;

import com.goldys.platform.support.PostgresContainerConfiguration;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class IngestionRunConcurrencyIntegrationTest {
  @Autowired IngestionRunService runService;
  @Autowired RawPayloadService payloads;
  @Autowired IngestionService ingestion;
  @Autowired IngestionRunRepository runs;
  @Autowired IngestionFailureRepository failures;
  @Autowired IngestionStageRepository stages;
  @Autowired RawRecordRepository raw;
  @Autowired PlatformTransactionManager transactions;
  @Autowired JdbcTemplate jdbc;

  @Test
  void concurrentCompletionCannotOverwriteAProcessingFailureWithSuccess() throws Exception {
    UUID runId = runService.start("LIGHTSPEED", "concurrent-processing", null, Instant.now());
    UUID rawId =
        payloads.persist(
            runId,
            "LIGHTSPEED",
            FetchMethod.FILE_EXPORT,
            "text/csv",
            new byte[] {1, 2},
            "UTF-8",
            "concurrent-processing",
            null);
    var counted = new CountDownLatch(1);
    var release = new CountDownLatch(1);
    var pauseOnce = new AtomicBoolean(true);
    // Pause after the actual database count, at the stale-success race seam. Every repository
    // operation and both transactions remain real; only this scheduling seam is controlled.
    var controlledFailures = mock(IngestionFailureRepository.class, delegatesTo(failures));
    doAnswer(
            call -> {
              long count = failures.countByIngestionRunId(call.getArgument(0));
              if (pauseOnce.compareAndSet(true, false)) {
                counted.countDown();
                assertThat(release.await(10, TimeUnit.SECONDS)).isTrue();
              }
              return count;
            })
        .when(controlledFailures)
        .countByIngestionRunId(any());
    var completing = new IngestionRunService(runs, controlledFailures, stages, raw);
    var transaction = new TransactionTemplate(transactions);
    try (var executor = Executors.newFixedThreadPool(2)) {
      var completionPid = new CompletableFuture<Integer>();
      var completion =
          CompletableFuture.supplyAsync(
              () ->
                  transaction.execute(
                      status -> {
                        completionPid.complete(
                            jdbc.queryForObject("select pg_backend_pid()", Integer.class));
                        return completing.complete(runId, null, Instant.now());
                      }),
              executor);
      CompletableFuture<Void> failure = null;
      try {
        assertThat(counted.await(10, TimeUnit.SECONDS)).isTrue();
        failure =
            CompletableFuture.runAsync(
                () ->
                    ingestion.recordStage(
                        rawId, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.FAILED),
                executor);
        awaitBlockedOrFinished(failure, completionPid.get(10, TimeUnit.SECONDS));
      } finally {
        release.countDown();
      }
      completion.get(10, TimeUnit.SECONDS);
      if (failure != null) failure.get(10, TimeUnit.SECONDS);
    }
    assertThat(runs.findById(runId).orElseThrow().status()).isEqualTo(IngestionStatus.PARTIAL);
    assertThat(failures.findByIngestionRunIdOrderByOccurredAtAsc(runId))
        .extracting(IngestionFailure::failureType)
        .containsExactly("PROCESSING_CANONICALIZED_FAILED");
    assertThat(
            stages.findAll().stream()
                .filter(stage -> stage.ingestionRunId().equals(runId))
                .toList())
        .singleElement()
        .satisfies(stage -> assertThat(stage.outcome()).isEqualTo(IngestionStageOutcome.FAILED));
    assertThat(runService.complete(runId, null, Instant.now())).isEqualTo(IngestionStatus.PARTIAL);
  }

  private void awaitBlockedOrFinished(CompletableFuture<Void> failure, int completingPid)
      throws Exception {
    long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
    while (!failure.isDone()) {
      if (Boolean.TRUE.equals(
          jdbc.queryForObject(
              "select exists(select 1 from pg_stat_activity where ? = any(pg_blocking_pids(pid)))",
              Boolean.class,
              completingPid))) return;
      assertThat(System.nanoTime())
          .as("failure transaction blocked behind completion")
          .isLessThan(deadline);
      Thread.sleep(10);
    }
    // Without the lock the failure commits first, then the paused completion overwrites it.
    failure.get(10, TimeUnit.SECONDS);
  }
}
