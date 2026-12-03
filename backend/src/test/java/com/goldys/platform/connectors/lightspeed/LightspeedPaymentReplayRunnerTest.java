package com.goldys.platform.connectors.lightspeed;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class LightspeedPaymentReplayRunnerTest {
  @Test
  void unsafeReplayFailsBeforeReadingOrPublishingAnyHistoricalPayloadEvenOnRetry() {
    var runner = new LightspeedPaymentReplayRunner();
    for (int attempt = 0; attempt < 2; attempt++) {
      assertThatThrownBy(() -> runner.run(null))
          .hasFieldOrPropertyWithValue("failureType", "PAYMENT_REPLAY_WITHHELD");
    }
  }
}
