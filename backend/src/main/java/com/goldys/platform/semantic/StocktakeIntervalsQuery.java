package com.goldys.platform.semantic;

import java.time.LocalDate;
import java.util.List;

public interface StocktakeIntervalsQuery {
  List<Interval> usableIntervals(LocalDate closingFrom, LocalDate closingTo);

  record Interval(
      int openingStocktakeId,
      LocalDate openingDate,
      int closingStocktakeId,
      LocalDate closingDate) {}
}
