package com.goldys.platform.semantic;

import java.time.LocalDate;

public interface DataCompletenessQuery {
  int MAX_DAYS = 92;

  DataCompleteness completeness(LocalDate from, LocalDate to);
}
