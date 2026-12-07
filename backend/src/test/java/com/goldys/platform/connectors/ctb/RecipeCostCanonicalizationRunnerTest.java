package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class RecipeCostCanonicalizationRunnerTest {
  @Test
  void withholdsEveryAttemptBeforeScanningOrWriting() {
    var runner = new RecipeCostCanonicalizationRunner();
    for (int attempt = 0; attempt < 2; attempt++) {
      assertThatThrownBy(() -> runner.run(null))
          .hasFieldOrPropertyWithValue("failureType", "RECIPE_COST_REPLAY_WITHHELD")
          .hasMessageContaining("withheld")
          .hasMessageContaining("ordering protection");
    }
  }
}
