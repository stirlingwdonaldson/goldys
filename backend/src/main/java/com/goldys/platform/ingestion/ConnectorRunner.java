package com.goldys.platform.ingestion;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.ingestion.port.IngestionSink;
import com.goldys.platform.ingestion.port.SourceConnector;
import com.goldys.platform.metrics.OperationalMetrics;
import io.micrometer.core.instrument.Timer;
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
    return run(connector, watermark, onComplete, null, null);
  }

  UUID run(
      SourceConnector connector,
      String watermark,
      Consumer<IngestionStatus> onComplete,
      ScheduledAdmissionAccounting.Schedule schedule,
      ScheduledAdmissionAccounting.Trigger trigger) {
    UUID runId =
        schedule == null
            ? runs.start(
                connector.sourceSystem(), connector.connectorName(), watermark, CLOCK.instant())
            : runs.startScheduled(
                connector.sourceSystem(),
                connector.connectorName(),
                watermark,
                CLOCK.instant(),
                schedule,
                trigger);
    try {
      executor.execute(() -> execute(runId, connector, watermark, onComplete));
    } catch (org.springframework.core.task.TaskRejectedException failure) {
      runs.recordException(runId, "EXECUTOR_REJECTED", failure, CLOCK.instant());
      IngestionStatus status = runs.complete(runId, null, CLOCK.instant());
      notifyCompletion(runId, connector, onComplete, status);
    }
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
      runs.recordException(runId, e.failureType(), e, CLOCK.instant());
      IngestionFailureReporter.reportClassified(
          runId, connector.sourceSystem(), e.failureType(), e.getMessage(), e);
    } catch (RunAlreadyCompletedException e) {
      log.warn("Run {} was closed while fetching from {}", runId, connector.sourceSystem());
    } catch (RuntimeException e) {
      log.warn(
          "Connector failure run={} source={} type=UNEXPECTED",
          runId,
          IngestionDiagnostics.source(connector.sourceSystem()));
      metrics.connectorFailure(connector.sourceSystem());
      runs.recordException(runId, "UNEXPECTED", e, CLOCK.instant());
      IngestionFailureReporter.reportUnexpected(runId, connector.sourceSystem(), e);
    } finally {
      metrics.stopConnector(sample, connector.sourceSystem());
    }

    IngestionStatus status = runs.complete(runId, watermark, CLOCK.instant());
    notifyCompletion(runId, connector, onComplete, status);
  }

  private void notifyCompletion(
      UUID runId,
      SourceConnector connector,
      Consumer<IngestionStatus> onComplete,
      IngestionStatus status) {
    if (onComplete != null) {
      try {
        onComplete.accept(status);
      } catch (RuntimeException e) {
        log.warn(
            "Run-completion callback failed run={} source={}",
            runId,
            IngestionDiagnostics.source(connector.sourceSystem()));
      }
    }
  }
}
