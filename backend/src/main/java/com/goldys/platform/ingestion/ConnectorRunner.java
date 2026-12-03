package com.goldys.platform.ingestion;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.ingestion.port.IngestionSink;
import com.goldys.platform.ingestion.port.SourceConnector;
import com.goldys.platform.metrics.OperationalMetrics;
import io.micrometer.core.instrument.Timer;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.time.Clock;
import java.util.UUID;
import java.util.function.Consumer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.stereotype.Service;

@Service
class ConnectorRunner {
  private static final Clock CLOCK = Clock.systemUTC();
  private static final Logger log = LoggerFactory.getLogger(ConnectorRunner.class);

  private final IngestionRunService runs;
  private final RawPayloadService payloads;
  private final TaskExecutor executor;
  private final OperationalMetrics metrics;

  ConnectorRunner(
      IngestionRunService runs,
      RawPayloadService payloads,
      @Qualifier("applicationTaskExecutor") TaskExecutor executor,
      OperationalMetrics metrics) {
    this.runs = runs;
    this.payloads = payloads;
    this.executor = executor;
    this.metrics = metrics;
  }

  UUID run(SourceConnector connector, String watermark) {
    return run(connector, watermark, null);
  }

  UUID run(SourceConnector connector, String watermark, Consumer<IngestionStatus> onComplete) {
    UUID runId =
        runs.start(connector.sourceSystem(), connector.connectorName(), watermark, CLOCK.instant());
    executor.execute(() -> execute(runId, connector, watermark, onComplete));
    return runId;
  }

  private void execute(
      UUID runId,
      SourceConnector connector,
      String watermark,
      Consumer<IngestionStatus> onComplete) {
    Timer.Sample sample = metrics.start();
    IngestionSink sink =
        payload -> {
          runs.recordFetched(runId);
          UUID rawId =
              payloads.persist(
                  runId,
                  connector.sourceSystem(),
                  payload.fetchMethod(),
                  payload.contentType(),
                  payload.bytes(),
                  payload.characterEncoding(),
                  payload.fetcherIdentity(),
                  payload.sourceRecordRef());
          metrics.payloadIngested(connector.sourceSystem());
          return rawId;
        };

    try {
      connector.fetch(watermark, sink);
    } catch (ConnectorFetchException e) {
      metrics.connectorFailure(connector.sourceSystem());
      runs.recordFailure(runId, e.failureType(), e.getMessage(), stackTraceOf(e), CLOCK.instant());
      IngestionFailureReporter.reportClassified(
          runId, connector.sourceSystem(), e.failureType(), e.getMessage(), e);
    } catch (RunAlreadyCompletedException e) {
      log.warn("Run {} was closed while fetching from {}", runId, connector.sourceSystem());
    } catch (RuntimeException e) {
      log.warn("Connector {} failed unexpectedly", connector.sourceSystem(), e);
      metrics.connectorFailure(connector.sourceSystem());
      runs.recordFailure(
          runId, "UNEXPECTED", e.getClass().getName(), stackTraceOf(e), CLOCK.instant());
      IngestionFailureReporter.reportUnexpected(runId, connector.sourceSystem(), e);
    } finally {
      metrics.stopConnector(sample, connector.sourceSystem());
    }

    IngestionStatus status = runs.complete(runId, watermark, CLOCK.instant());
    if (onComplete != null) {
      try {
        onComplete.accept(status);
      } catch (RuntimeException e) {
        log.warn("Run-completion callback failed for {}", connector.sourceSystem(), e);
      }
    }
  }

  private static String stackTraceOf(Throwable t) {
    StringWriter sw = new StringWriter();
    t.printStackTrace(new PrintWriter(sw));
    return sw.toString();
  }
}
