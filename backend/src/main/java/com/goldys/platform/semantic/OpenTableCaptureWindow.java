package com.goldys.platform.semantic;

import java.time.LocalDate;

/**
 * The reservation days an OpenTable API capture refetches. The connector pulls by this rule and
 * reservation settlement reads by it, so a day only counts as captured if a run actually refetched
 * it.
 */
public final class OpenTableCaptureWindow {
  public static final int INCREMENTAL_PAST_DAYS = 60;

  private OpenTableCaptureWindow() {}

  /** First trading day an incremental capture run on venue date {@code today} refetches. */
  public static LocalDate incrementalFrom(LocalDate today) {
    return halfMonthStart(today.minusDays(INCREMENTAL_PAST_DAYS));
  }

  public static LocalDate halfMonthStart(LocalDate date) {
    return date.getDayOfMonth() <= 15 ? date.withDayOfMonth(1) : date.withDayOfMonth(16);
  }
}
