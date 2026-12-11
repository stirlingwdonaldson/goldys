package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.OpenTableCaptureWindow;
import com.goldys.platform.semantic.SourceCaptureQuery.Capture;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

record ReservationSettlement(List<Span> spans) {
  record Span(LocalDate from, LocalDate through) {}

  static ReservationSettlement of(List<Capture> captures, ZoneId zone) {
    List<Span> raw = new ArrayList<>();
    for (Capture capture : captures) {
      LocalDate started = LocalDate.ofInstant(capture.startedAt(), zone);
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
