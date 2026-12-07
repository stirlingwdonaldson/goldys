package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class RecipeIngredientCanonicalizationRunnerTest {
  @Test
  void withholdsEveryAttemptBeforeScanningOrWriting() {
    var runner = new RecipeIngredientCanonicalizationRunner();
    for (int attempt = 0; attempt < 2; attempt++) {
      assertThatThrownBy(() -> runner.run(null))
          .hasFieldOrPropertyWithValue("failureType", "RECIPE_INGREDIENT_REPLAY_WITHHELD")
          .hasMessageContaining("withheld")
          .hasMessageContaining("ordering protection");
    }
  }
}
