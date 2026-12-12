package com.goldys.platform.connectors.lightspeed;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.goldys.platform.canonical.CanonicalDailySalesIngest;
import com.goldys.platform.canonical.CanonicalPaymentQuery;
import com.goldys.platform.canonical.CanonicalPaymentQuery.PaymentDailyTotal;
import com.goldys.platform.canonical.DailySalesInput;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class LightspeedDailySalesDerivationRunnerTest {

  private static com.goldys.platform.ingestion.PaymentImportIssues clearIssues() {
    var issues = mock(com.goldys.platform.ingestion.PaymentImportIssues.class);
    when(issues.coverage(any(), any()))
        .thenReturn(
            new com.goldys.platform.ingestion.PaymentImportIssues.Coverage(0, List.of(), 0));
    return issues;
  }

  @Test
  void refusesToDeriveSalesFromPaymentsWithUnresolvedImportIssues() {
    var query = mock(CanonicalPaymentQuery.class);
    var ingest = mock(CanonicalDailySalesIngest.class);
    var issues = clearIssues();
    when(issues.coverage(any(), any()))
        .thenReturn(
            new com.goldys.platform.ingestion.PaymentImportIssues.Coverage(1, List.of(), 1));
    org.assertj.core.api.Assertions.assertThatThrownBy(
            () -> new LightspeedDailySalesDerivationRunner(query, ingest, issues).run(null))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("recovered");
    org.mockito.Mockito.verifyNoInteractions(query, ingest);
  }

  @Test
  void refusesPublicationWhenAnImportIssueAppearsDuringThePaymentRead() {
    var query = mock(CanonicalPaymentQuery.class);
    var ingest = mock(CanonicalDailySalesIngest.class);
    var issues = clearIssues();
    var held = new java.util.concurrent.atomic.AtomicBoolean(false);
    when(issues.coverage(any(), any()))
        .thenAnswer(
            invocation ->
                new com.goldys.platform.ingestion.PaymentImportIssues.Coverage(
                    held.get() ? 1 : 0, List.of(), held.get() ? 1 : 0));
    when(query.dailyTotals(any(), any()))
        .thenAnswer(
            invocation -> {
              held.set(true);
              return List.of(
                  new PaymentDailyTotal(LocalDate.of(2026, 1, 5), new BigDecimal("110"), RAW));
            });
    org.assertj.core.api.Assertions.assertThatThrownBy(
            () -> new LightspeedDailySalesDerivationRunner(query, ingest, issues).run(null))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("recovered");
    org.mockito.Mockito.verifyNoInteractions(ingest);
  }

  private static final UUID RAW = UUID.randomUUID();

  @Test
  void derivesGstAtOneEleventh() {
    PaymentDailyTotal total =
        new PaymentDailyTotal(LocalDate.parse("2026-01-05"), new BigDecimal("110.00"), RAW);

    DailySalesInput input = LightspeedDailySalesDerivationRunner.derive(total);

    assertThat(input.sourceSystem()).isEqualTo("LIGHTSPEED_PAYMENTS");
    assertThat(input.tradingDate()).isEqualTo(LocalDate.parse("2026-01-05"));
    assertThat(input.totalSales()).isEqualByComparingTo("110.00");
    assertThat(input.gstTotal()).isEqualByComparingTo("10.00");
    assertThat(input.netTotal()).isEqualByComparingTo("100.00");
    assertThat(input.rawRecordId()).isEqualTo(RAW);
  }

  @Test
  void recordsDailySalesForEachDerivedDate() {
    CanonicalPaymentQuery query = mock(CanonicalPaymentQuery.class);
    CanonicalDailySalesIngest ingest = mock(CanonicalDailySalesIngest.class);
    LocalDate from = LocalDate.parse("2026-01-01");
    LocalDate to = LocalDate.parse("2026-03-31");
    PaymentDailyTotal a =
        new PaymentDailyTotal(LocalDate.parse("2026-01-05"), new BigDecimal("110.00"), RAW);
    PaymentDailyTotal b =
        new PaymentDailyTotal(LocalDate.parse("2026-01-06"), new BigDecimal("55.00"), RAW);
    when(query.dailyTotals(from, to)).thenReturn(List.of(a, b));

    new LightspeedDailySalesDerivationRunner(query, ingest, clearIssues()).run(null);

    ArgumentCaptor<DailySalesInput> captor = ArgumentCaptor.forClass(DailySalesInput.class);
    verify(ingest, times(2)).record(captor.capture());
    assertThat(captor.getAllValues())
        .extracting(DailySalesInput::tradingDate)
        .containsExactly(LocalDate.parse("2026-01-05"), LocalDate.parse("2026-01-06"));
  }

  @Test
  void skipsADateWithZeroPayments() {
    CanonicalPaymentQuery query = mock(CanonicalPaymentQuery.class);
    CanonicalDailySalesIngest ingest = mock(CanonicalDailySalesIngest.class);
    when(query.dailyTotals(any(), any())).thenReturn(List.of());

    new LightspeedDailySalesDerivationRunner(query, ingest, clearIssues()).run(null);

    verify(ingest, never()).record(any());
  }
}
