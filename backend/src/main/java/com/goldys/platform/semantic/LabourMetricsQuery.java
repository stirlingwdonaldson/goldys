package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface LabourMetricsQuery {

  List<LabourMetric> dailyLabour(LocalDate from, LocalDate to);

  List<PendingLabour> pendingLabour(LocalDate from, LocalDate to);

  BigDecimal scheduledHours(LocalDate from, LocalDate to);

  BigDecimal actualHours(LocalDate from, LocalDate to);

  BigDecimal labourCost(LocalDate from, LocalDate to);

  BigDecimal scheduledVsActualVariance(LocalDate from, LocalDate to);
}
