package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.time.LocalDate;
import java.util.Collections;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;

class ResolvedProductSalesLimitsTest {
  @Test
  void rejectsRangeBeforeRepositoryRead() {
    var repository = mock(ResolvedProductSalesRepository.class, CALLS_REAL_METHODS);
    var query = new ResolvedProductSalesQuery(repository);
    assertThatThrownBy(() -> query.productSales(LocalDate.of(1, 1, 1), LocalDate.of(9999, 1, 1)))
        .isInstanceOf(IllegalArgumentException.class);
    verify(repository, never())
        .findByTradingDateBetweenOrderByTradingDateAscProductNameKeyAsc(
            any(), any(), any(Pageable.class));
  }

  @Test
  void installsSqlLimitAndRejectsSentinelWithoutReturningPartialTotals() {
    var repository = mock(ResolvedProductSalesRepository.class, CALLS_REAL_METHODS);
    var query = new ResolvedProductSalesQuery(repository);
    var from = LocalDate.of(2026, 1, 1);
    when(repository.findByTradingDateBetweenOrderByTradingDateAscProductNameKeyAsc(
            eq(from), eq(from), argThat((Pageable p) -> p.getPageSize() == 100001)))
        .thenReturn(Collections.nCopies(100001, null));
    assertThatThrownBy(() -> query.productSales(from, from))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("row limit");
  }
}
