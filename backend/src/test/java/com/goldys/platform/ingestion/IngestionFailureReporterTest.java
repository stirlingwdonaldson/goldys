package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.*;

import io.sentry.Sentry;
import io.sentry.protocol.SentryId;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class IngestionFailureReporterTest {

  @Test
  void sanitizedEventKeepsFramesButNeverTheOriginalMessageOrCause() {
    RuntimeException original =
        new IllegalStateException("GET https://vendor.example/api?token=SECRET failed");

    var sanitized =
        new IngestionFailureReporter.SanitizedIngestionFailure(
            "Ingestion failure [CTB] " + original.getClass().getName(), original.getStackTrace());

    assertThat(sanitized.getMessage()).doesNotContain("SECRET").contains("IllegalStateException");
    assertThat(sanitized.getCause()).isNull();
    assertThat(sanitized.getStackTrace()).isEqualTo(original.getStackTrace());
  }

  @Test
  void classifiedSentryEventNeverIncludesDetailCausesOrSuppressedExceptions() {
    var original =
        new RuntimeException("unstructured-private-text", new RuntimeException("token=SECRET"));
    original.addSuppressed(new RuntimeException("private suppressed payload"));
    try (var sentry = mockStatic(Sentry.class)) {
      sentry
          .when(
              () ->
                  Sentry.captureException(any(Throwable.class), any(io.sentry.ScopeCallback.class)))
          .thenAnswer(
              call -> {
                Throwable event = call.getArgument(0);
                assertThat(event.getMessage())
                    .contains("Source authentication failed")
                    .doesNotContain("SECRET", "unstructured-private-text", "private");
                assertThat(event.getCause()).isNull();
                assertThat(event.getSuppressed()).isEmpty();
                assertThat(event.getStackTrace()).isEqualTo(original.getStackTrace());
                return SentryId.EMPTY_ID;
              });
      IngestionFailureReporter.reportClassified(
          UUID.randomUUID(),
          "CTB",
          "AUTH_FAILED",
          "token=SECRET arbitrary-private-payload",
          original);
      sentry.verify(
          () -> Sentry.captureException(any(Throwable.class), any(io.sentry.ScopeCallback.class)));
    }
  }

  @Test
  void reportingWithoutAConfiguredSentryIsANoOp() {
    assertThatCode(
            () -> {
              IngestionFailureReporter.reportUnexpected(
                  UUID.randomUUID(), "CTB", new IllegalStateException("boom"));
              IngestionFailureReporter.reportClassified(
                  UUID.randomUUID(),
                  "CTB",
                  "AUTH_FAILED",
                  "login rejected",
                  new RuntimeException());
            })
        .doesNotThrowAnyException();
  }
}
