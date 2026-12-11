package com.goldys.platform.semantic;

import java.time.LocalDate;

public record CoversMetric(
    LocalDate date, Long covers, String authoritativeSource, boolean hasConflict) {

  public CoversMetric(
      LocalDate date, long covers, String authoritativeSource, boolean hasConflict) {
    this(date, Long.valueOf(covers), authoritativeSource, hasConflict);
  }
}
