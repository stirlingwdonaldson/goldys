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
      List<String> notices) {
    public Qualification {
      affectedDates = List.copyOf(affectedDates);
      notices = List.copyOf(notices);
    }
  }
}
