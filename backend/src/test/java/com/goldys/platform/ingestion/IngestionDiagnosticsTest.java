package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class IngestionDiagnosticsTest {
  @Test
  void unknownLabelsAndArbitraryMessagesNeverEnterDiagnostics() {
    String secret = "https://source.test?token=SECRET payload=private";
    assertThat(IngestionDiagnostics.type(secret)).isEqualTo("UNCLASSIFIED_SOURCE_FAILURE");
    assertThat(IngestionDiagnostics.source(secret)).isEqualTo("OTHER");
    assertThat(IngestionDiagnostics.detail(secret)).doesNotContain(secret);
    var failure = new RuntimeException(secret, new RuntimeException(secret));
    failure.addSuppressed(new RuntimeException(secret));
    assertThat(IngestionDiagnostics.frames(failure))
        .contains("IngestionDiagnosticsTest")
        .doesNotContain("SECRET", "private", "Caused by:", "Suppressed:");
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(
      strings = {
        "SFTP_LIST_FAILED",
        "SFTP_DOWNLOAD_FAILED",
        "SFTP_RETRY_CHECK_FAILED",
        "SFTP_PROCESSING_FAILED",
        "SFTP_PROCESSING_INCOMPLETE",
        "SFTP_MARK_PROCESSED_FAILED",
        "FUTURE_CONNECTOR_42_FAILED"
      })
  void codeOwnedFailureClassificationsRemainExtensible(String type) {
    assertThat(IngestionDiagnostics.type(type)).isEqualTo(type);
  }

  @Test
  void historicalDisplayUsesOnlyRecognizedLabelsWithoutRestrictingLiveCodes() {
    assertThat(IngestionDiagnostics.historicalType("PRIVATE_TOKEN_ABC123"))
        .isEqualTo("UNCLASSIFIED_SOURCE_FAILURE");
    assertThat(IngestionDiagnostics.historicalType("FUTURE_CONNECTOR_42_FAILED"))
        .isEqualTo("UNCLASSIFIED_SOURCE_FAILURE");
    assertThat(IngestionDiagnostics.type("FUTURE_CONNECTOR_42_FAILED"))
        .isEqualTo("FUTURE_CONNECTOR_42_FAILED");
    assertThat(IngestionDiagnostics.historicalType("TANDA_PUBLICATION_HELD"))
        .isEqualTo("SOURCE_PUBLICATION_HELD");
    assertThat(IngestionDiagnostics.historicalType("TANDA_TOKEN_REJECTED"))
        .isEqualTo("SOURCE_AUTHENTICATION_FAILED");
    assertThat(IngestionDiagnostics.historicalType("CONNECTOR_SCHEMA_MISMATCH"))
        .isEqualTo("CONNECTOR_SCHEMA_MISMATCH");
    assertThat(IngestionDiagnostics.historicalType("OPENTABLE_SIGN_IN_NEEDED"))
        .isEqualTo("SOURCE_SIGN_IN_NEEDED");
    assertThat(IngestionDiagnostics.detail("OPENTABLE_SIGN_IN_NEEDED"))
        .startsWith("OpenTable sign-in needed");
    assertThat(IngestionFailure.isNoteType("OPENTABLE_SIGN_IN_NEEDED")).isTrue();
  }
}
