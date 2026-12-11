package com.goldys.platform.canonical;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class InvoicePlausibilityTest {
  private static final LocalDate TODAY = LocalDate.of(2026, 12, 11);

  @ParameterizedTest
  @ValueSource(strings = {"Unknown", " unknown ", "N/A", "TBA", "-", "?", ""})
  void placeholderNumbersAreHeld(String number) {
    assertThat(InvoicePlausibility.holdReason(number, TODAY, TODAY)).isPresent();
  }

  @ParameterizedTest
  @ValueSource(strings = {"73", "# 00226", "INV-4416", "274758141", "20/09/26"})
  void realNumbersPass(String number) {
    assertThat(InvoicePlausibility.holdReason(number, TODAY, TODAY)).isEmpty();
  }

  @Test
  void datesOutsideTheWindowAreHeldAndTheBoundsAreInclusive() {
    assertThat(InvoicePlausibility.holdReason("1", LocalDate.of(1989, 10, 1), TODAY)).isPresent();
    assertThat(InvoicePlausibility.holdReason("1", LocalDate.of(2019, 12, 31), TODAY)).isPresent();
    assertThat(InvoicePlausibility.holdReason("1", LocalDate.of(2020, 1, 1), TODAY)).isEmpty();
    assertThat(InvoicePlausibility.holdReason("1", TODAY.plusDays(60), TODAY)).isEmpty();
    assertThat(InvoicePlausibility.holdReason("1", TODAY.plusDays(61), TODAY))
        .contains("invoice date 2027-02-10 is more than 60 days ahead");
  }
}
