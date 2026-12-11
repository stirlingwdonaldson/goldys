package com.goldys.platform.semantic;

import java.time.LocalDate;

public record ServicePeriodCovers(LocalDate date, String servicePeriod, Long covers) {

  public ServicePeriodCovers(LocalDate date, String servicePeriod, long covers) {
    this(date, servicePeriod, Long.valueOf(covers));
  }
}
