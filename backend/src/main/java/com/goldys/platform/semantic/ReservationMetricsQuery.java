package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ReservationMetricsQuery {

  List<CoversMetric> dailyCovers(LocalDate from, LocalDate to);

  Optional<ReservationSummary> summary(LocalDate date);

  List<ReservationSummary> dailySummaries(LocalDate from, LocalDate to);

  List<ServicePeriodCovers> coversByServicePeriod(LocalDate from, LocalDate to);

  PeriodComparison comparePeriods(Period a, Period b);

  Optional<BigDecimal> noShowRate(LocalDate from, LocalDate to);

  Optional<BigDecimal> bookingToCoverConversion(LocalDate from, LocalDate to);
}
