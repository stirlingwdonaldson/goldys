package com.goldys.platform.semantic;

import java.time.LocalDate;

public record Period(LocalDate from, LocalDate to) {
  public Period {
    if (to.isBefore(from)) {
      throw new IllegalArgumentException("to is before from");
    }
  }
}
