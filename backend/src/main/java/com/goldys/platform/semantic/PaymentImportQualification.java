package com.goldys.platform.semantic;

import java.time.LocalDate;
import java.util.List;

public interface PaymentImportQualification {
  Qualification qualification(LocalDate from, LocalDate to);

  Qualification allHistory();

  record Qualification(
      long unresolvedRows,
      List<LocalDate> affectedDates,
      boolean hasUndatedRows,
      List<String> notices,
      List<DayCount> days,
      long undatedRows) {
    public Qualification {
      affectedDates = List.copyOf(affectedDates);
      notices = List.copyOf(notices);
      days = List.copyOf(days);
    }
  }

  record DayCount(LocalDate date, long count) {}
}
