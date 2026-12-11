package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class MissingValuesTest {
  @Test
  void missingCanonicalAmountHoldsTheProjectionInsteadOfCountingZero() {
    assertThatThrownBy(() -> MissingValues.require(null, "sale-item amount"))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("sale-item amount is missing");
    assertThat(MissingValues.require(BigDecimal.TEN, "sale-item amount")).isEqualTo(BigDecimal.TEN);
  }
}
