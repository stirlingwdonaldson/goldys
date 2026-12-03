package com.goldys.platform.reconciliation;

import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;

public final class ServicePeriod {
  public static final String LUNCH = "LUNCH";
  public static final String DINNER = "DINNER";

  private ServicePeriod() {}

  public static String classify(Instant reservationAt, ZoneId zone, LocalTime lunchCutoff) {
    LocalTime local = reservationAt.atZone(zone).toLocalTime();
    return local.isBefore(lunchCutoff) ? LUNCH : DINNER;
  }
}
