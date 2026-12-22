package com.goldys.platform.application;

import com.goldys.platform.semantic.LabourSalesDay;
import com.goldys.platform.semantic.PendingLabour;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.function.Function;

public record LabourPercent(
    String from,
    String to,
    BigDecimal labourPercent,
    BigDecimal fohPercent,
    BigDecimal bohPercent,
    BigDecimal wages,
    BigDecimal netSales,
    List<String> excludedDays,
    List<LabourSalesDay> days,
    List<PendingLabour> pending) {

  static LabourPercent of(
      LocalDate from, LocalDate to, List<LabourSalesDay> days, List<PendingLabour> pending) {
    List<LabourSalesDay> paired =
        days.stream().filter(d -> d.wages() != null && d.netSales() != null).toList();
    BigDecimal sales = sum(paired, LabourSalesDay::netSales);
    BigDecimal wages = sum(paired, LabourSalesDay::wages);
    return new LabourPercent(
        from.toString(),
        to.toString(),
        share(wages, sales),
        share(sum(paired, LabourSalesDay::fohWages), sales),
        share(sum(paired, LabourSalesDay::bohWages), sales),
        wages,
        sales,
        days.stream().filter(d -> !paired.contains(d)).map(d -> d.date().toString()).toList(),
        days,
        pending);
  }

  private static BigDecimal sum(
      List<LabourSalesDay> days, Function<LabourSalesDay, BigDecimal> pick) {
    return days.isEmpty()
        ? null
        : days.stream().map(pick).filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add);
  }

  private static BigDecimal share(BigDecimal part, BigDecimal whole) {
    return part == null || whole == null || whole.signum() <= 0
        ? null
        : part.divide(whole, 4, RoundingMode.HALF_UP);
  }
}
