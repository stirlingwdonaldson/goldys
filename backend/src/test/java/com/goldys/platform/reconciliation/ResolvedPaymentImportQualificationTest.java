package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

import com.goldys.platform.ingestion.PaymentImportIssues;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class ResolvedPaymentImportQualificationTest {
  @Test
  void qualifiesDatedAndUndatedRejectionsAndClearsOnlyWhenLedgerHasNone() {
    var issues = mock(PaymentImportIssues.class);
    var date = LocalDate.of(2026, 10, 1);
    when(issues.coverage(date, date))
        .thenReturn(
            new PaymentImportIssues.Coverage(
                2, List.of(new PaymentImportIssues.DateCount(date, 2)), 0),
            new PaymentImportIssues.Coverage(1, List.of(), 1),
            new PaymentImportIssues.Coverage(0, List.of(), 0));
    var query = new ResolvedPaymentImportQualification(issues);

    var dated = query.qualification(date, date);
    assertThat(dated.unresolvedRows()).isEqualTo(2);
    assertThat(dated.affectedDates()).containsExactly(date);
    assertThat(dated.days())
        .containsExactly(
            new com.goldys.platform.semantic.PaymentImportQualification.DayCount(date, 2));
    assertThat(dated.undatedRows()).isZero();
    assertThat(dated.notices())
        .singleElement()
        .asString()
        .contains("Incomplete payment subtotal", "accepted rows only", "2026-10-01");
    var undated = query.qualification(date, date);
    assertThat(undated.hasUndatedRows()).isTrue();
    assertThat(undated.undatedRows()).isEqualTo(1);
    assertThat(undated.notices())
        .singleElement()
        .asString()
        .contains("may affect any selected period");
    assertThat(query.qualification(date, date).notices()).isEmpty();
  }
}
