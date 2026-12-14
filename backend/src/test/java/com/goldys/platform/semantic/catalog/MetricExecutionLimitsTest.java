package com.goldys.platform.semantic.catalog;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

import com.goldys.platform.semantic.TrustQuery;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class MetricExecutionLimitsTest {
  private static final java.time.Clock CLOCK =
      java.time.Clock.fixed(
          java.time.Instant.parse("2026-09-10T02:00:00Z"),
          java.time.ZoneId.of("Australia/Melbourne"));

  private static MetricQuery query(LocalDate from, LocalDate to, TimeGrain grain) {
    return new MetricQuery(
        MetricId.SALES_GROSS, new TimeRange(from, to, Calendar.CALENDAR), grain, Set.of(), null);
  }

  @Test
  void rejectsHugeRangesBeforeExecutorOrTrustReadsIncludingTotal() {
    MetricExecutor executor = mock(MetricExecutor.class);
    when(executor.ids()).thenReturn(Set.of(MetricId.SALES_GROSS));
    TrustQuery trust = mock(TrustQuery.class);
    var service = new MetricQueryServiceImpl(new MetricCatalog(), List.of(executor), trust, CLOCK);
    clearInvocations(executor);
    for (TimeGrain grain : TimeGrain.values()) {
      assertThatThrownBy(
              () -> service.query(query(LocalDate.of(1, 1, 1), LocalDate.of(9999, 12, 31), grain)))
          .isInstanceOf(IllegalArgumentException.class)
          .hasMessageContaining("3661");
    }
    verifyNoInteractions(executor, trust);
  }

  @Test
  void supportsWeeklyAnnualAndExistingTenYearHistoryBoundary() {
    LocalDate from = LocalDate.of(2016, 1, 1);
    for (int days : List.of(7, 366, 3661)) {
      assertThatCode(
              () ->
                  new MetricCatalog()
                      .validateQuery(query(from, from.plusDays(days - 1), TimeGrain.DAY)))
          .doesNotThrowAnyException();
    }
    assertThatThrownBy(
            () ->
                new MetricCatalog()
                    .validateQuery(query(from, from.plusDays(3661), TimeGrain.TOTAL)))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void batchReservesSummaryAndDerivedWorkBeforeExecution() {
    MetricQuery q = query(LocalDate.of(2016, 1, 1), LocalDate.of(2026, 1, 1), TimeGrain.TOTAL);
    assertThatCode(() -> MetricExecutionLimits.validateBatch(java.util.Collections.nCopies(6, q)))
        .doesNotThrowAnyException();
    assertThatThrownBy(
            () -> MetricExecutionLimits.validateWork(java.util.Collections.nCopies(8, q)))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("work limit");
  }

  @Test
  void productGroupCalendarsCannotAmplifyBoundedInputIntoHugeOutput() {
    MetricQuery q = query(LocalDate.of(2020, 1, 1), LocalDate.of(2020, 12, 31), TimeGrain.DAY);
    assertThatThrownBy(() -> MetricExecutionLimits.validateProductOutput(q, 100))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("point/work");
    assertThatCode(() -> MetricExecutionLimits.validateProductOutput(q, 10))
        .doesNotThrowAnyException();
  }
}
