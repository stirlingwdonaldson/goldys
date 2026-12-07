package com.goldys.platform.connectors.opentable;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class OpenTableReviewsCanonicalizationRunnerTest {
  @Test
  void withholdsEveryAttemptBeforeScanningOrWriting() {
    var runner = new OpenTableReviewsCanonicalizationRunner();
    for (int attempt = 0; attempt < 2; attempt++) {
      assertThatThrownBy(() -> runner.run(null))
          .hasFieldOrPropertyWithValue("failureType", "OPENTABLE_REVIEW_REPLAY_WITHHELD")
          .hasMessageContaining("withheld")
          .hasMessageContaining("ordering protection");
    }
  }
}
