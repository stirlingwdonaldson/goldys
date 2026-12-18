package com.goldys.platform.application;

import com.goldys.platform.forecasting.ForecastInputSnapshot;
import com.goldys.platform.semantic.catalog.MetricCoverage;
import com.goldys.platform.semantic.catalog.MetricProvenance;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

final class ForecastInputGaps {
  private static final Map<String, String> LABELS =
      Map.of(
          "sales.net", "Net sales",
          "sales.food", "Food sales",
          "sales.bev", "Drink sales",
          "reservations.bookings", "Bookings",
          "reservations.booked_covers", "Booked covers");
  private static final List<String> ORDER =
      List.of(
          "sales.net",
          "sales.food",
          "sales.bev",
          "reservations.bookings",
          "reservations.booked_covers");
  private static final int SHOWN_RANGES = 6;
  private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d", Locale.ENGLISH);
  private static final DateTimeFormatter DAY_MONTH_YEAR =
      DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);

  private ForecastInputGaps() {}

  static List<String> of(ForecastInputSnapshot snapshot) {
    Map<List<LocalDate>, List<String>> labelsByGap = new LinkedHashMap<>();
    for (String metric : ORDER) {
      MetricProvenance provenance = snapshot.provenance().get(metric);
      if (provenance == null || provenance.coverage() == null) continue;
      List<LocalDate> missing = missingSinceFirstObserved(provenance.coverage());
      if (!missing.isEmpty()) {
        labelsByGap.computeIfAbsent(missing, k -> new ArrayList<>()).add(LABELS.get(metric));
      }
    }
    List<String> lines = new ArrayList<>();
    labelsByGap.forEach(
        (days, labels) ->
            lines.add(
                joinLabels(labels)
                    + ": "
                    + days.size()
                    + (days.size() == 1 ? " day" : " days")
                    + " missing ("
                    + ranges(days)
                    + ")"));
    snapshot.notices().stream().filter(ForecastInputGaps::isOwnNotice).forEach(lines::add);
    if (!labelsByGap.isEmpty()) {
      lines.add("Missing days are left out of the forecast, not counted as zero.");
    }
    return List.copyOf(lines);
  }

  private static List<LocalDate> missingSinceFirstObserved(MetricCoverage coverage) {
    LocalDate first = coverage.observedDates().stream().min(LocalDate::compareTo).orElse(null);
    if (first == null) return List.of();
    return coverage.missingDates().stream().filter(day -> !day.isBefore(first)).toList();
  }

  private static boolean isOwnNotice(String notice) {
    int colon = notice.indexOf(": ");
    boolean perMetric = colon > 0 && LABELS.containsKey(notice.substring(0, colon));
    return !perMetric && !notice.startsWith("Forecast uses an immutable input snapshot");
  }

  private static String joinLabels(List<String> labels) {
    if (labels.size() == 1) return labels.getFirst();
    String head = String.join(", ", labels.subList(0, labels.size() - 1));
    return head + " and " + labels.getLast().toLowerCase(Locale.ENGLISH);
  }

  static String ranges(List<LocalDate> days) {
    List<String> parts = new ArrayList<>();
    int i = 0;
    while (i < days.size()) {
      LocalDate start = days.get(i);
      LocalDate end = start;
      while (i + 1 < days.size()
          && days.get(i + 1).equals(end.plusDays(1))
          && days.get(i + 1).getMonth() == start.getMonth()) {
        end = days.get(++i);
      }
      parts.add(
          start.equals(end)
              ? start.format(DAY_MONTH_YEAR)
              : start.format(DAY) + "–" + end.format(DAY_MONTH_YEAR));
      i++;
    }
    if (parts.size() <= SHOWN_RANGES) return String.join(", ", parts);
    return String.join(", ", parts.subList(0, SHOWN_RANGES))
        + " and "
        + (parts.size() - SHOWN_RANGES)
        + " more";
  }
}
