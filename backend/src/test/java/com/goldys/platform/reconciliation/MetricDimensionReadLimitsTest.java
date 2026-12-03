package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;

class MetricDimensionReadLimitsTest {
  private static final LocalDate FROM = LocalDate.of(2016, 1, 1);
  private static final LocalDate TO = FROM.plusDays(3660);

  @Test
  void saleItemCategoryReadInstallsSqlCapAndNeverReturnsTruncatedRows() {
    var repository = mock(ResolvedSaleItemDayRepository.class, CALLS_REAL_METHODS);
    when(repository.findByTradingDateBetweenOrderByTradingDateAscCategoryNameAsc(
            eq(FROM), eq(TO), argThat((Pageable p) -> p.getPageSize() == 100001)))
        .thenReturn(Collections.nCopies(100001, null));
    assertThatThrownBy(
            () -> repository.findByTradingDateBetweenOrderByTradingDateAscCategoryNameAsc(FROM, TO))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("row limit");
  }

  @Test
  void labourAndTrustReadInstallsSqlCapAndNeverReturnsTruncatedRows() {
    var repository = mock(ResolvedLabourDayRepository.class, CALLS_REAL_METHODS);
    when(repository.findByTradingDateBetweenOrderByTradingDateAscDepartmentAsc(
            eq(FROM), eq(TO), argThat((Pageable p) -> p.getPageSize() == 100001)))
        .thenReturn(Collections.nCopies(100001, null));
    assertThatThrownBy(
            () -> repository.findByTradingDateBetweenOrderByTradingDateAscDepartmentAsc(FROM, TO))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("row limit");
  }

  @Test
  void reservationAndTrustReadInstallsSqlCapAndNeverReturnsTruncatedRows() {
    var repository = mock(ResolvedReservationDayRepository.class, CALLS_REAL_METHODS);
    when(repository.findByTradingDateBetweenOrderByTradingDateAscServicePeriodAsc(
            eq(FROM), eq(TO), argThat((Pageable p) -> p.getPageSize() == 100001)))
        .thenReturn(Collections.nCopies(100001, null));
    assertThatThrownBy(
            () ->
                repository.findByTradingDateBetweenOrderByTradingDateAscServicePeriodAsc(FROM, TO))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("row limit");
  }

  @Test
  void paymentAndTrustReadSupportsHistoricalBoundaryAndRejectsOverflowAndLongerRanges() {
    var repository = mock(ResolvedPaymentDayRepository.class, CALLS_REAL_METHODS);
    when(repository.findByTradingDateBetweenOrderByTradingDateAscPaymentTypeNameAsc(
            eq(FROM), eq(TO), argThat((Pageable p) -> p.getPageSize() == 100001)))
        .thenReturn(List.of());
    assertThat(repository.findByTradingDateBetweenOrderByTradingDateAscPaymentTypeNameAsc(FROM, TO))
        .isEmpty();
    when(repository.findByTradingDateBetweenOrderByTradingDateAscPaymentTypeNameAsc(
            eq(FROM), eq(TO), any(Pageable.class)))
        .thenReturn(Collections.nCopies(100001, null));
    assertThatThrownBy(
            () ->
                repository.findByTradingDateBetweenOrderByTradingDateAscPaymentTypeNameAsc(
                    FROM, TO))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("row limit");
    clearInvocations(repository);
    assertThatThrownBy(
            () ->
                repository.findByTradingDateBetweenOrderByTradingDateAscPaymentTypeNameAsc(
                    FROM, TO.plusDays(1)))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("3661");
    verify(repository, never())
        .findByTradingDateBetweenOrderByTradingDateAscPaymentTypeNameAsc(
            any(), any(), any(Pageable.class));
  }
}
