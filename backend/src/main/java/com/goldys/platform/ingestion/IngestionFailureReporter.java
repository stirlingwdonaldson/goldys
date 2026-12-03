package com.goldys.platform.ingestion;

import io.sentry.Sentry;
import io.sentry.SentryLevel;
import java.util.List;
import java.util.Map;
import java.util.UUID;

final class IngestionFailureReporter {
  private IngestionFailureReporter() {}

  static void reportClassified(
      UUID runId, String sourceSystem, String failureType, String detail, Throwable source) {
    report(
        runId,
        sourceSystem,
        IngestionDiagnostics.type(failureType),
        IngestionDiagnostics.detail(failureType),
        source);
  }

  static void reportUnexpected(UUID runId, String sourceSystem, Throwable source) {
    report(runId, sourceSystem, "UNEXPECTED", IngestionDiagnostics.detail("UNEXPECTED"), source);
  }

  private static void report(
      UUID runId, String sourceSystem, String failureType, String message, Throwable source) {
    sourceSystem = IngestionDiagnostics.source(sourceSystem);
    final String safeSource = sourceSystem;
    try {
      SanitizedIngestionFailure event =
          new SanitizedIngestionFailure(
              "Ingestion failure [" + sourceSystem + "] " + message, source.getStackTrace());
      Sentry.captureException(
          event,
          scope -> {
            scope.setLevel(SentryLevel.ERROR);
            scope.setTag("source_system", safeSource);
            scope.setTag("failure_type", failureType);
            scope.setFingerprint(List.of("ingestion-failure", safeSource, failureType));
            scope.setContexts("ingestion", Map.of("run_id", String.valueOf(runId)));
          });
    } catch (RuntimeException ignored) {
    }
  }

  static final class SanitizedIngestionFailure extends RuntimeException {
    SanitizedIngestionFailure(String message, StackTraceElement[] frames) {
      super(message, null, false, true);
      setStackTrace(frames);
    }
  }
}
