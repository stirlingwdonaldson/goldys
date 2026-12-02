package com.goldys.platform.connectors.tanda;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/** Pure request planning; a plan neither fetches nor authorizes historical publication. */
public final class TandaCapturePlan {
  private TandaCapturePlan() {}

  public record Request(String endpoint, String dataset, boolean paged) {}

  /** Explicit inclusive historical scope. First use and source coverage remain unverified. */
  public static List<Request> historical(LocalDate from, LocalDate to) {
    return requests(from, to, to);
  }

  static List<Request> regular(LocalDate today, int historyDays) {
    if (historyDays < 1 || historyDays > 366)
      throw new IllegalArgumentException("Tanda history days must be 1–366");
    return requests(today.minusDays(historyDays - 1L), today, today.plusDays(14));
  }

  static List<Request> publication(LocalDate from, LocalDate workedTo, LocalDate rosterTo) {
    if (rosterTo.isBefore(workedTo) || rosterTo.isAfter(workedTo.plusDays(14)))
      throw new IllegalArgumentException("Invalid roster horizon");
    return requests(from, workedTo, rosterTo);
  }

  private static List<Request> requests(LocalDate from, LocalDate workedTo, LocalDate rosterTo) {
    Objects.requireNonNull(from, "from");
    Objects.requireNonNull(workedTo, "to");
    long days = ChronoUnit.DAYS.between(from, workedTo) + 1;
    if (days < 1 || days > 366)
      throw new IllegalArgumentException("Tanda capture range must be 1–366 inclusive days");
    var requests = new ArrayList<Request>();
    requests.add(new Request("locations", "locations", false));
    requests.add(new Request("departments", "departments", true));
    requests.add(new Request("users?show_inactive=true&show_wages=true", "users", true));
    for (LocalDate start = from; !start.isAfter(rosterTo); start = start.plusDays(7)) {
      LocalDate end = start.plusDays(6);
      if (end.isAfter(rosterTo)) end = rosterTo;
      requests.add(
          new Request(
              "schedules?from="
                  + start
                  + "&to="
                  + end
                  + "&show_costs=true&show_award_interpretation=true",
              "schedules",
              true));
    }
    requests.add(
        new Request(
            "leave?from=" + from + "&to=" + rosterTo + "&include_inactive=true", "leave", true));
    // Pay-period envelopes repeat across dates; the validated mapper deduplicates shift IDs.
    for (LocalDate day = from; !day.isAfter(workedTo); day = day.plusDays(1)) {
      requests.add(
          new Request(
              "timesheets/on/"
                  + day
                  + "?show_costs=true&include_oncosts=true"
                  + "&show_award_interpretation=true&show_variance=true&skip_status_update=true",
              "timesheets",
              true));
    }
    return List.copyOf(requests);
  }
}
