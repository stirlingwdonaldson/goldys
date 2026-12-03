package com.goldys.platform.ingestion;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.ingestion.port.FetchedPayload;
import com.goldys.platform.ingestion.port.IngestionSink;
import com.goldys.platform.ingestion.port.SourceConnector;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class ConnectorRunnerTest {
  @Autowired ConnectorRunner runner;
  @Autowired IngestionRunService runService;
  @Autowired IngestionRunRepository runs;
  @Autowired RawRecordRepository rawRecords;
  @Autowired IngestionFailureRepository failures;

  @Test
  void tandaMissingCredentialCreatesDurableFailedRun() {
    var connector =
        new com.goldys.platform.connectors.tanda.TandaConnector(
            "",
            1,
            com.goldys.platform.config.VenueClock.system(
                java.time.ZoneId.of("Australia/Melbourne")),
            org.mockito.Mockito.mock(
                com.goldys.platform.connectors.tanda.TandaPublicationService.class));
    UUID runId = runner.run(connector, null);
    assertThat(awaitTerminal(runId)).isEqualTo(IngestionStatus.FAILED);
    assertThat(rawRecords.findByIngestionRunId(runId)).isEmpty();
    assertThat(failures.findByIngestionRunIdOrderByOccurredAtAsc(runId))
        .extracting(IngestionFailure::failureType)
        .containsExactly("TANDA_NOT_CONFIGURED");
  }

  @Test
  void tandaMappingGateKeepsRawEvidenceAndPartialRun() {
    byte[] bytes = "[ { \"id\": 1 } ]\n".getBytes(UTF_8);
    SourceConnector connector =
        new SourceConnector() {
          public String sourceSystem() {
            return "TANDA";
          }

          public String connectorName() {
            return "tanda-api";
          }

          public void fetch(String watermark, IngestionSink sink) {
            sink.accept(
                new FetchedPayload(
                    FetchMethod.API,
                    "application/json",
                    bytes,
                    "UTF-8",
                    "tanda-timesheets",
                    "timesheets/on/2026-11-26?page=1&page_size=100"));
            throw new ConnectorFetchException(
                "TANDA_MAPPING_PENDING", "Evidence requires validation");
          }
        };
    UUID runId = runner.run(connector, null);
    assertThat(awaitTerminal(runId)).isEqualTo(IngestionStatus.PARTIAL);
    assertThat(rawRecords.findByIngestionRunId(runId))
        .singleElement()
        .satisfies(record -> assertThat(record.payloadBytes()).isEqualTo(bytes));
    assertThat(failures.findByIngestionRunIdOrderByOccurredAtAsc(runId))
        .extracting(IngestionFailure::failureType)
        .containsExactly("TANDA_MAPPING_PENDING");
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(strings = {"date", "integer", "json"})
  void stocktakeParserFailuresRetainBytesAndSanitizeDurableStackAndLogs(String kind) {
    String json =
        switch (kind) {
          case "date" ->
              "{\"data\":[{\"stocktakeId\":1,\"stocktakeDate\":\"PRIVATE_SOURCE_MARKER\"}]}";
          case "integer" ->
              "{\"data\":[{\"stocktakeId\":\"PRIVATE_SOURCE_MARKER\",\"stocktakeDate\":\"2026-11-11\"}]}";
          default -> "{PRIVATE_SOURCE_MARKER";
        };
    byte[] bytes = json.getBytes(UTF_8);
    var logger =
        (ch.qos.logback.classic.Logger)
            org.slf4j.LoggerFactory.getLogger(org.slf4j.Logger.ROOT_LOGGER_NAME);
    var logs =
        new ch.qos.logback.core.read.ListAppender<ch.qos.logback.classic.spi.ILoggingEvent>();
    logs.start();
    logger.addAppender(logs);
    try {
      UUID runId =
          runner.run(
              fixture(
                  sink -> {
                    UUID raw =
                        sink.accept(
                            new FetchedPayload(
                                FetchMethod.API,
                                "application/json",
                                bytes,
                                "UTF-8",
                                "ctb-stocktakes",
                                null));
                    new com.goldys.platform.connectors.ctb.CtbStocktakeParser()
                        .parseStocktakes(bytes, raw);
                  }),
              null);
      assertThat(awaitTerminal(runId)).isEqualTo(IngestionStatus.PARTIAL);
      var retained = rawRecords.findByIngestionRunId(runId).getFirst();
      assertThat(retained.payloadBytes()).containsExactly(bytes);
      assertThat(failures.findByIngestionRunIdOrderByOccurredAtAsc(runId))
          .singleElement()
          .satisfies(
              failure -> {
                assertThat(failure.detail())
                    .contains("retained evidence")
                    .doesNotContain("PRIVATE_SOURCE_MARKER");
                assertThat(failure.stackTrace())
                    .contains("CtbStocktakeParser")
                    .doesNotContain("PRIVATE_SOURCE_MARKER", "Caused by:");
              });
      for (var event : logs.list) {
        assertThat(event.getFormattedMessage()).doesNotContain("PRIVATE_SOURCE_MARKER");
        if (event.getThrowableProxy() != null)
          assertThat(
                  ch.qos.logback.classic.spi.ThrowableProxyUtil.asString(event.getThrowableProxy()))
              .doesNotContain("PRIVATE_SOURCE_MARKER");
      }
    } finally {
      logger.detachAppender(logs);
      logs.stop();
    }
  }

  private static FetchedPayload page(String html) {
    return new FetchedPayload(
        FetchMethod.SCRAPE, "text/html", html.getBytes(UTF_8), "UTF-8", "fixture", null);
  }

  @Test
  void payloadAcceptedBeforeConnectorFailureRemainsPersisted() {
    SourceConnector connector =
        new SourceConnector() {
          @Override
          public String sourceSystem() {
            return "LIGHTSPEED";
          }

          @Override
          public String connectorName() {
            return "fixture";
          }

          @Override
          public void fetch(String watermark, IngestionSink sink) {
            sink.accept(page("<table>first</table>"));
            throw new ConnectorFetchException("SCHEMA_MISMATCH", "second page changed");
          }
        };

    UUID runId = runner.run(connector, null);

    assertThat(awaitTerminal(runId)).isEqualTo(IngestionStatus.PARTIAL);
    assertThat(rawRecords.findByIngestionRunId(runId)).hasSize(1);
    assertThat(failures.findByIngestionRunIdOrderByOccurredAtAsc(runId))
        .extracting(IngestionFailure::failureType)
        .containsExactly("SCHEMA_MISMATCH");
  }

  @Test
  void connectorThatDeliversEverythingCompletesAsSuccess() {
    SourceConnector connector = fixture(sink -> sink.accept(page("<table>only</table>")));

    UUID runId = runner.run(connector, "page-1");

    assertThat(awaitTerminal(runId)).isEqualTo(IngestionStatus.SUCCESS);
    IngestionRun run = runs.findById(runId).orElseThrow();
    assertThat(run.fetchedCount()).isEqualTo(1);
    assertThat(run.persistedCount()).isEqualTo(1);
    assertThat(rawRecords.findByIngestionRunId(runId)).hasSize(1);
  }

  @Test
  void connectorWithNothingNewCompletesAsNoNewData() {
    SourceConnector connector = fixture(sink -> {});

    UUID runId = runner.run(connector, "week-1");

    assertThat(awaitTerminal(runId)).isEqualTo(IngestionStatus.NO_NEW_DATA);
    assertThat(runs.findById(runId).orElseThrow().outputWatermark()).isEqualTo("week-1");
    assertThat(failures.findByIngestionRunIdOrderByOccurredAtAsc(runId)).isEmpty();
  }

  @Test
  void unexpectedFailureIsRecordedWithoutLeakingItsMessage() {
    SourceConnector connector =
        fixture(
            sink -> {
              var failure =
                  new IllegalStateException(
                      "token=super-secret-value", new RuntimeException("nested-private-payload"));
              failure.addSuppressed(new RuntimeException("suppressed-private-payload"));
              throw failure;
            });

    var logger =
        (ch.qos.logback.classic.Logger) org.slf4j.LoggerFactory.getLogger(ConnectorRunner.class);
    var logs =
        new ch.qos.logback.core.read.ListAppender<ch.qos.logback.classic.spi.ILoggingEvent>();
    logs.start();
    logger.addAppender(logs);
    try {
      UUID runId = runner.run(connector, null);

      assertThat(awaitTerminal(runId)).isEqualTo(IngestionStatus.FAILED);
      assertThat(failures.findByIngestionRunIdOrderByOccurredAtAsc(runId))
          .singleElement()
          .satisfies(
              failure -> {
                assertThat(failure.failureType()).isEqualTo("UNEXPECTED");
                assertThat(failure.detail()).contains("message-free stack frames");
                assertThat(failure.stackTrace())
                    .doesNotContain(
                        "super-secret-value",
                        "nested-private-payload",
                        "suppressed-private-payload");
                assertThat(failure.detail()).doesNotContain("super-secret-value");
              });
      for (var event : logs.list) {
        assertThat(event.getFormattedMessage())
            .doesNotContain(
                "super-secret-value", "nested-private-payload", "suppressed-private-payload");
        assertThat(event.getThrowableProxy()).isNull();
      }
    } finally {
      logger.detachAppender(logs);
      logs.stop();
    }
  }

  @Test
  void runClosedWhileFetchingRecordsNoSpuriousUnexpectedFailure() throws InterruptedException {
    CountDownLatch firstPayloadPersisted = new CountDownLatch(1);
    CountDownLatch releaseSecondPayload = new CountDownLatch(1);
    CountDownLatch secondAttemptFinished = new CountDownLatch(1);

    SourceConnector connector =
        new SourceConnector() {
          @Override
          public String sourceSystem() {
            return "CTB";
          }

          @Override
          public String connectorName() {
            return "ctb-revenue";
          }

          @Override
          public void fetch(String watermark, IngestionSink sink) {
            sink.accept(page("<table>first</table>"));
            firstPayloadPersisted.countDown();
            try {
              releaseSecondPayload.await();
            } catch (InterruptedException e) {
              Thread.currentThread().interrupt();
              return;
            }
            try {
              sink.accept(page("<table>second</table>"));
            } finally {
              secondAttemptFinished.countDown();
            }
          }
        };

    UUID runId = runner.run(connector, null);

    firstPayloadPersisted.await();
    runService.recordFailure(
        runId, "RUN_INTERRUPTED", "interrupted by application restart", null, Instant.now());
    runService.complete(runId, null, Instant.now());

    releaseSecondPayload.countDown();
    secondAttemptFinished.await();

    assertThat(awaitTerminal(runId)).isEqualTo(IngestionStatus.PARTIAL);
    assertThat(failures.findByIngestionRunIdOrderByOccurredAtAsc(runId))
        .extracting(IngestionFailure::failureType)
        .containsExactly("RUN_INTERRUPTED");
  }

  @Test
  void fetchedPayloadCopiesItsBytes() {
    byte[] bytes = {1, 2, 3};
    FetchedPayload payload =
        new FetchedPayload(FetchMethod.API, "application/json", bytes, "UTF-8", "fixture", null);

    bytes[0] = 9;
    payload.bytes()[1] = 9;

    assertThat(payload.bytes()).isEqualTo(new byte[] {1, 2, 3});
  }

  private IngestionStatus awaitTerminal(UUID runId) {
    long deadline = System.currentTimeMillis() + 10_000;
    while (System.currentTimeMillis() < deadline) {
      IngestionRun run = runs.findById(runId).orElseThrow();
      if (run.status() != IngestionStatus.RUNNING) {
        return run.status();
      }
      try {
        Thread.sleep(25);
      } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
        throw new AssertionError("interrupted while awaiting run completion", e);
      }
    }
    throw new AssertionError("run " + runId + " did not reach a terminal state");
  }

  private static SourceConnector fixture(java.util.function.Consumer<IngestionSink> body) {
    return new SourceConnector() {
      @Override
      public String sourceSystem() {
        return "LIGHTSPEED";
      }

      @Override
      public String connectorName() {
        return "fixture";
      }

      @Override
      public void fetch(String watermark, IngestionSink sink) {
        body.accept(sink);
      }
    };
  }
}
