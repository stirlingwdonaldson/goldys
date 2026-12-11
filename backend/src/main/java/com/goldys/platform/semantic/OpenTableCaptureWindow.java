package com.goldys.platform.semantic;

import java.time.LocalDate;

public final class OpenTableCaptureWindow {
  public static final int INCREMENTAL_PAST_DAYS = 60;

  private OpenTableCaptureWindow() {}

  public static LocalDate incrementalFrom(LocalDate today) {
    return halfMonthStart(today.minusDays(INCREMENTAL_PAST_DAYS));
  }

  public static LocalDate halfMonthStart(LocalDate date) {
    return date.getDayOfMonth() <= 15 ? date.withDayOfMonth(1) : date.withDayOfMonth(16);
  }
}
