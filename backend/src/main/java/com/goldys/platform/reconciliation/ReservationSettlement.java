package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.OpenTableCaptureWindow;
import com.goldys.platform.semantic.SourceCaptureQuery.Capture;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * The trading days whose reservation outcomes a successful OpenTable API capture refetched after
 * the day ended. A capture started on venue date S settles the days it refetched before S: every
 * earlier day for FULL, and from {@link OpenTableCaptureWindow#incrementalFrom} otherwise. Days no
 * capture refetched, such as a sign-in lapse longer than the incremental window, stay unsettled
 * until a FULL sync.
 */
record ReservationSettlement(List<Span> spans) {
  record Span(LocalDate from, LocalDate through) {}

  static ReservationSettlement of(List<Capture> captures, ZoneId zone) {
    List<Span> raw = new ArrayList<>();
    for (Capture capture : captures) {
      LocalDate started = LocalDate.ofInstant(capture.startedAt(), zone);
      // The connector reads "today" moments after the run starts, possibly past midnight, so
      // assume the later date: its window starts no earlier.
      LocalDate from =
          capture.full()
              ? LocalDate.MIN
              : OpenTableCaptureWindow.incrementalFrom(started.plusDays(1));
      if (!from.isAfter(started.minusDays(1))) raw.add(new Span(from, started.minusDays(1)));
    }
    raw.sort(Comparator.comparing(Span::from));
    List<Span> merged = new ArrayList<>();
    for (Span span : raw) {
      Span last = merged.isEmpty() ? null : merged.getLast();
      if (last != null && !span.from().isAfter(last.through().plusDays(1))) {
        if (span.through().isAfter(last.through())) {
          merged.set(merged.size() - 1, new Span(last.from(), span.through()));
        }
      } else {
        merged.add(span);
      }
    }
    return new ReservationSettlement(List.copyOf(merged));
  }

  boolean settles(LocalDate date) {
    return settlesAll(date, date);
  }

  boolean settlesAll(LocalDate from, LocalDate to) {
    return spans.stream().anyMatch(s -> !from.isBefore(s.from()) && !to.isAfter(s.through()));
  }
}
