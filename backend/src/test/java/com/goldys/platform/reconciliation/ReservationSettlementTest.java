package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.reconciliation.ReservationSettlement.Span;
import com.goldys.platform.semantic.SourceCaptureQuery.Capture;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.Test;

class ReservationSettlementTest {
  private static final ZoneId MELBOURNE = ZoneId.of("Australia/Melbourne");

  @Test
  void dailyIncrementalCapturesMergeIntoOneSpan() {
    var settlement =
        ReservationSettlement.of(
            List.of(
                capture("2026-12-01T19:00:00Z", false), // 2 Dec venue time
                capture("2026-12-02T19:00:00Z", false)),
            MELBOURNE);

    assertThat(settlement.spans())
        .containsExactly(new Span(LocalDate.of(2026, 10, 1), LocalDate.of(2026, 12, 2)));
  }

  @Test
  void aLapseLongerThanTheIncrementalWindowLeavesAGapUntilAFullSync() {
    var lapse =
        List.of(capture("2026-03-11T00:00:00Z", false), capture("2026-06-20T00:00:00Z", false));
    var settlement = ReservationSettlement.of(lapse, MELBOURNE);

    assertThat(settlement.settles(LocalDate.of(2026, 3, 10))).isTrue();
    assertThat(settlement.settles(LocalDate.of(2026, 4, 15))).isFalse();
    assertThat(settlement.settles(LocalDate.of(2026, 4, 16))).isTrue();
    assertThat(settlement.settlesAll(LocalDate.of(2026, 3, 1), LocalDate.of(2026, 6, 1))).isFalse();

    var healed =
        ReservationSettlement.of(
            List.of(lapse.get(0), lapse.get(1), capture("2026-06-21T00:00:00Z", true)), MELBOURNE);
    assertThat(healed.settlesAll(LocalDate.of(2020, 1, 1), LocalDate.of(2026, 6, 20))).isTrue();
  }

  @Test
  void theCaptureDayItselfAndNoCapturesSettleNothing() {
    assertThat(ReservationSettlement.of(List.of(), MELBOURNE).settles(LocalDate.of(2026, 1, 1)))
        .isFalse();
    var settlement =
        ReservationSettlement.of(List.of(capture("2026-12-02T01:53:31Z", false)), MELBOURNE);
    assertThat(settlement.settles(LocalDate.of(2026, 12, 1))).isTrue();
    assertThat(settlement.settles(LocalDate.of(2026, 12, 2))).isFalse();
  }

  private static Capture capture(String startedAt, boolean full) {
    return new Capture(Instant.parse(startedAt), full);
  }
}
