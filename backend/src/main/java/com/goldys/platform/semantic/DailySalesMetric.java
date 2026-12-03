package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;

public record DailySalesMetric(
    LocalDate tradingDate,
    BigDecimal grossSales,
    BigDecimal netSales,
    BigDecimal gst,
    String authoritativeSource,
    boolean hasConflict,
    BigDecimal appliedTolerance) {
  public DailySalesMetric(
      LocalDate date,
      BigDecimal gross,
      BigDecimal net,
      BigDecimal gst,
      String source,
      boolean conflict) {
    this(date, gross, net, gst, source, conflict, null);
  }
}
