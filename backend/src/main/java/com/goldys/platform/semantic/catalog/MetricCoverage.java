package com.goldys.platform.semantic.catalog;

import java.time.LocalDate;
import java.util.List;

public record MetricCoverage(
    LocalDate from,
    LocalDate to,
    List<LocalDate> observedDates,
    List<LocalDate> unresolvedDates,
    List<LocalDate> absentDates,
    boolean expectedTradingPopulationKnown) {
  public MetricCoverage(
      LocalDate from,
      LocalDate to,
      List<LocalDate> observed,
      List<LocalDate> unresolved,
      List<LocalDate> absent) {
    this(from, to, observed, unresolved, absent, false);
  }

  public MetricCoverage {
    observedDates = List.copyOf(observedDates);
    unresolvedDates = List.copyOf(unresolvedDates);
    absentDates = List.copyOf(absentDates);
  }

  /**
   * Drops absent days on or after the venue's open trading day: those days have not closed, so no
   * resolved record is expected yet and their absence is not a gap. Unresolved days stay.
   */
  public MetricCoverage excludingAbsentFrom(LocalDate openTradingDate) {
    List<LocalDate> due = absentDates.stream().filter(d -> d.isBefore(openTradingDate)).toList();
    return due.size() == absentDates.size()
        ? this
        : new MetricCoverage(
            from, to, observedDates, unresolvedDates, due, expectedTradingPopulationKnown);
  }

  public List<LocalDate> missingDates() {
    return java.util.stream.Stream.concat(unresolvedDates.stream(), absentDates.stream())
        .sorted()
        .toList();
  }

  public List<String> notices() {
    if (unresolvedDates.isEmpty() && absentDates.isEmpty()) return List.of();
    String detail =
        observedDates.size()
            + " observed day(s), "
            + unresolvedDates.size()
            + " unresolved day(s), "
            + absentDates.size()
            + " day(s) without a resolved record";
    return List.of("Incomplete subtotal: " + detail);
  }
}
