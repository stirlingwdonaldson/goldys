package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;

class TradingDayCaptureTest {
  private static final ZoneId MELBOURNE = ZoneId.of("Australia/Melbourne");
  private static final LocalDate SATURDAY = LocalDate.of(2026, 12, 19);

  @Test
  void aSnapshotTakenDuringTheTradingDayIsNotTheDaysTotal() {
    assertThat(
            TradingDayCapture.afterDayEnded(
                SATURDAY, Instant.parse("2026-12-19T02:55:19Z"), MELBOURNE))
        .isFalse();
  }

  @Test
  void aCaptureFromVenueMidnightOnwardsCounts() {
    assertThat(
            TradingDayCapture.afterDayEnded(
                SATURDAY, Instant.parse("2026-12-19T13:00:00Z"), MELBOURNE))
        .isTrue();
    assertThat(
            TradingDayCapture.afterDayEnded(
                SATURDAY, Instant.parse("2026-12-19T12:59:59Z"), MELBOURNE))
        .isFalse();
  }
}
