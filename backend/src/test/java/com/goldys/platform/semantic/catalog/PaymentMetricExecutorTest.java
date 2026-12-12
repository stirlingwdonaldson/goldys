package com.goldys.platform.semantic.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.goldys.platform.semantic.PaymentMetricsQuery;
import com.goldys.platform.semantic.PaymentMix;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class PaymentMetricExecutorTest {
  private static com.goldys.platform.semantic.PaymentImportQualification qualification(
      com.goldys.platform.semantic.PaymentImportQualification.Qualification result) {
    var query = mock(com.goldys.platform.semantic.PaymentImportQualification.class);
    when(query.qualification(
            org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any()))
        .thenReturn(result);
    return query;
  }

  @Test
  void preservesWarningWhenRecoveryClearsIssuesDuringThePaymentRead() {
    var q = mock(PaymentMetricsQuery.class);
    var issues = mock(com.goldys.platform.semantic.PaymentImportQualification.class);
    var date = LocalDate.of(2026, 10, 1);
    var recovered = new java.util.concurrent.atomic.AtomicBoolean(false);
    when(issues.qualification(date, date))
        .thenAnswer(
            invocation ->
                new com.goldys.platform.semantic.PaymentImportQualification.Qualification(
                    recovered.get() ? 0 : 1,
                    List.of(date),
                    false,
                    recovered.get()
                        ? List.of()
                        : List.of("Incomplete payment subtotal: recovery pending"),
                    List.of(),
                    0));
    when(q.dailyMix(date, date))
        .thenAnswer(
            invocation -> {
              recovered.set(true);
              return List.of(
                  new PaymentMix(date, "Cash", new BigDecimal("50"), BigDecimal.ZERO, 1, false));
            });
    var executor = new PaymentMetricExecutor(q, new MetricCatalog(), issues);
    var query =
        new MetricQuery(
            MetricId.PAYMENTS_AMOUNT,
            new TimeRange(date, date, Calendar.CALENDAR),
            TimeGrain.DAY,
            Set.of(),
            null);
    assertThat(executor.evaluate(query).notices())
        .contains("Incomplete payment subtotal: recovery pending");
    assertThat(executor.evaluate(query).notices()).isEmpty();
  }

  @Test
  void sumsAmountAcrossTendersForADay() {
    PaymentMetricsQuery q = mock(PaymentMetricsQuery.class);
    LocalDate d = LocalDate.of(2026, 9, 13);
    when(q.dailyMix(d, d))
        .thenReturn(
            List.of(
                new PaymentMix(d, "Tyro", new BigDecimal("222"), BigDecimal.ZERO, 4, false),
                new PaymentMix(d, "Cash", new BigDecimal("50"), new BigDecimal("3"), 1, false)));

    PaymentMetricExecutor executor =
        new PaymentMetricExecutor(
            q,
            new MetricCatalog(),
            qualification(
                new com.goldys.platform.semantic.PaymentImportQualification.Qualification(
                    0, List.of(), false, List.of(), List.of(), 0)));
    MetricResult result =
        executor.evaluate(
            new MetricQuery(
                MetricId.PAYMENTS_AMOUNT,
                new TimeRange(d, d, Calendar.CALENDAR),
                TimeGrain.DAY,
                Set.of(),
                null));

    assertThat(((TimeSeriesResult) result).series().get(0).points().get(0).value())
        .isEqualByComparingTo("272.00");
  }

  @Test
  void preservesKnownPaymentSubtotalAndQuarantineWarningForAmountAndTip() {
    var q = mock(PaymentMetricsQuery.class);
    var d = LocalDate.of(2026, 9, 13);
    when(q.dailyMix(d, d))
        .thenReturn(
            List.of(
                new PaymentMix(d, "Cash", new BigDecimal("50"), new BigDecimal("3"), 1, false)));
    var qualification =
        new com.goldys.platform.semantic.PaymentImportQualification.Qualification(
            1,
            List.of(d),
            false,
            List.of("Incomplete payment subtotal: rejected row"),
            List.of(),
            0);
    var executor = new PaymentMetricExecutor(q, new MetricCatalog(), qualification(qualification));
    for (var metric : List.of(MetricId.PAYMENTS_AMOUNT, MetricId.PAYMENTS_TIP)) {
      var result =
          (TimeSeriesResult)
              executor.evaluate(
                  new MetricQuery(
                      metric,
                      new TimeRange(d, d, Calendar.CALENDAR),
                      TimeGrain.DAY,
                      Set.of(),
                      null));
      assertThat(result.notices()).containsExactly("Incomplete payment subtotal: rejected row");
      assertThat(result.series().getFirst().points().getFirst().value())
          .isEqualByComparingTo(metric == MetricId.PAYMENTS_AMOUNT ? "50" : "3");
      assertThat(result.provenance().coverage().observedDates()).containsExactly(d);
    }
  }

  @Test
  void preservesQuarantineWarningEvenWhenNoAcceptedPaymentsExist() {
    var q = mock(PaymentMetricsQuery.class);
    var d = LocalDate.of(2026, 9, 13);
    when(q.dailyMix(d, d)).thenReturn(List.of());
    var executor =
        new PaymentMetricExecutor(
            q,
            new MetricCatalog(),
            qualification(
                new com.goldys.platform.semantic.PaymentImportQualification.Qualification(
                    1,
                    List.of(),
                    true,
                    List.of("Incomplete payment subtotal: undated rejected row"),
                    List.of(),
                    0)));
    var result =
        (TimeSeriesResult)
            executor.evaluate(
                new MetricQuery(
                    MetricId.PAYMENTS_AMOUNT,
                    new TimeRange(d, d, Calendar.CALENDAR),
                    TimeGrain.DAY,
                    Set.of(),
                    null));
    assertThat(result.notices()).contains("Incomplete payment subtotal: undated rejected row");
    assertThat(result.series().getFirst().points().getFirst().value()).isNull();
  }

  @Test
  void sumsTipAcrossTendersForADay() {
    PaymentMetricsQuery q = mock(PaymentMetricsQuery.class);
    LocalDate d = LocalDate.of(2026, 9, 13);
    when(q.dailyMix(d, d))
        .thenReturn(
            List.of(
                new PaymentMix(d, "Tyro", new BigDecimal("222"), new BigDecimal("1"), 4, false)));

    PaymentMetricExecutor executor =
        new PaymentMetricExecutor(
            q,
            new MetricCatalog(),
            qualification(
                new com.goldys.platform.semantic.PaymentImportQualification.Qualification(
                    0, List.of(), false, List.of(), List.of(), 0)));
    MetricResult result =
        executor.evaluate(
            new MetricQuery(
                MetricId.PAYMENTS_TIP,
                new TimeRange(d, d, Calendar.CALENDAR),
                TimeGrain.DAY,
                Set.of(),
                null));

    assertThat(((TimeSeriesResult) result).series().get(0).points().get(0).value())
        .isEqualByComparingTo("1");
  }
}
