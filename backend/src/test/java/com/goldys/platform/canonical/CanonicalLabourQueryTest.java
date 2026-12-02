package com.goldys.platform.canonical;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class CanonicalLabourQueryTest {
  @Test
  void dateProjectionNeverLoadsUnrelatedHistory() {
    var repository = mock(CanonicalLabourEntryRepository.class);
    var dates = List.of(LocalDate.of(2026, 11, 20));
    when(repository.findAllCurrent())
        .thenThrow(new AssertionError("Unbounded labour history read"));
    when(repository.findCurrentForDates(eq(dates), any())).thenReturn(List.of());
    assertThat(new CanonicalLabourQuery(repository).currentLabourForDates(dates)).isEmpty();
    verify(repository)
        .findCurrentForDates(dates, org.springframework.data.domain.PageRequest.of(0, 50001));
    verify(repository, never()).findAllCurrent();
  }

  @Test
  void oversizedDateProjectionFailsInsteadOfTruncating() {
    var repository = mock(CanonicalLabourEntryRepository.class);
    var dates = List.of(LocalDate.of(2026, 11, 20));
    when(repository.findCurrentForDates(eq(dates), any()))
        .thenReturn(java.util.Collections.nCopies(50001, null));
    org.assertj.core.api.Assertions.assertThatThrownBy(
            () -> new CanonicalLabourQuery(repository).currentLabourForDates(dates))
        .hasMessageContaining("exceeds 50000");
  }
}
