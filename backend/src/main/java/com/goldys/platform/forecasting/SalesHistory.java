package com.goldys.platform.forecasting;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.goldys.platform.semantic.BookingPickupPoint;
import com.goldys.platform.semantic.catalog.MetricPoint;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public record SalesHistory(
    LocalDate start, List<BigDecimal> net, List<List<Integer>> bookedByLead) {
  static final int DAYS = 1355;
  static final int LEAD_DAYS = 14;

  public SalesHistory {
    net = Collections.unmodifiableList(new ArrayList<>(net));
    bookedByLead = bookedByLead.stream().map(List::copyOf).toList();
  }

  static LocalDate from(LocalDate historyTo) {
    return historyTo.minusDays(DAYS - 1L);
  }

  static SalesHistory of(
      LocalDate historyTo, List<MetricPoint> net, List<BookingPickupPoint> pickup) {
    if (pickup.isEmpty()) return null;
    LocalDate start = from(historyTo);
    int[][] book = new int[DAYS + LEAD_DAYS][LEAD_DAYS + 1];
    for (BookingPickupPoint p : pickup) {
      long day = ChronoUnit.DAYS.between(start, p.tradingDate());
      if (day < 0 || day >= book.length || p.leadDays() < 0 || p.leadDays() > LEAD_DAYS) continue;
      book[(int) day][p.leadDays()] = Math.toIntExact(p.bookedCovers());
    }
    List<List<Integer>> rows = new ArrayList<>(book.length);
    for (int[] row : book) rows.add(java.util.Arrays.stream(row).boxed().toList());
    return new SalesHistory(
        start,
        ForecastSeriesAssembler.align(ForecastSeriesAssembler.axis(start, historyTo), net),
        rows);
  }
}
