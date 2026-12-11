package com.goldys.platform.reconciliation;

import com.goldys.platform.ingestion.IngestionDayActivity;
import com.goldys.platform.semantic.DataCompleteness;
import com.goldys.platform.semantic.DataCompleteness.DatasetDay;
import com.goldys.platform.semantic.DataCompleteness.DayStatus;
import com.goldys.platform.semantic.DataCompleteness.Issue;
import com.goldys.platform.semantic.DataCompleteness.SalesAgreementDay;
import com.goldys.platform.semantic.DataCompleteness.SourceDay;
import com.goldys.platform.semantic.DataCompleteness.SourceFreshness;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

final class DataCompletenessAssembly {
  static final BigDecimal MIN_SALES_TOLERANCE = new BigDecimal("50");
  static final BigDecimal SALES_TOLERANCE_SHARE = new BigDecimal("0.01");
  static final LocalDate TANDA_COVERAGE_START = LocalDate.of(2026, 11, 23);

  enum Expectation {
    DAILY,
    CAPTURED_THROUGH,
    SPARSE
  }

  record DatasetSpec(String dataset, Expectation expectation, LocalDate fixedStart) {}

  record SourceSpec(
      String source,
      String primaryConnector,
      Duration expectedEvery,
      Duration staleAfter,
      List<DatasetSpec> datasets) {}

  static final List<SourceSpec> SOURCES =
      List.of(
          new SourceSpec(
              "LIGHTSPEED",
              "lightspeed-insights",
              Duration.ofDays(1),
              Duration.ofHours(36),
              List.of(
                  new DatasetSpec("daily-sales", Expectation.DAILY, null),
                  new DatasetSpec("payments", Expectation.DAILY, null),
                  new DatasetSpec("sale-items", Expectation.DAILY, null))),
          new SourceSpec(
              "CTB",
              "ctb-revenue",
              Duration.ofDays(1),
              Duration.ofHours(36),
              List.of(
                  new DatasetSpec("daily-sales", Expectation.DAILY, null),
                  new DatasetSpec("product-sales", Expectation.SPARSE, null),
                  new DatasetSpec("invoices", Expectation.SPARSE, null))),
          new SourceSpec(
              "TANDA",
              "tanda-api",
              Duration.ofHours(1),
              Duration.ofHours(3),
              List.of(new DatasetSpec("labour", Expectation.DAILY, TANDA_COVERAGE_START))),
          new SourceSpec(
              "OPENTABLE",
              "opentable-api",
              Duration.ofDays(1),
              Duration.ofHours(36),
              List.of(new DatasetSpec("reservations", Expectation.CAPTURED_THROUGH, null))));

  record Published(String source, String dataset, LocalDate date, long records) {}

  record SalesTotal(LocalDate date, String sourceSystem, BigDecimal total) {}

  private DataCompletenessAssembly() {}

  static DataCompleteness assemble(
      LocalDate from,
      LocalDate to,
      Instant now,
      ZoneId zone,
      List<Published> published,
      List<Published> firstPublished,
      List<SalesTotal> sales,
      List<IngestionDayActivity.Activity> activity,
      List<IngestionDayActivity.Flag> flags,
      List<IngestionDayActivity.ConnectorRuns> runs) {
    LocalDate today = now.atZone(zone).toLocalDate();
    Map<String, Long> counts = new HashMap<>();
    published.forEach(
        p -> counts.merge(key(p.source(), p.dataset(), p.date()), p.records(), Long::sum));
    Map<String, LocalDate> starts = new HashMap<>();
    firstPublished.stream()
        .filter(p -> p.date() != null)
        .forEach(p -> starts.put(p.source() + "|" + p.dataset(), p.date()));
    Map<String, IngestionDayActivity.Activity> activityByDay =
        activity.stream()
            .collect(Collectors.toMap(a -> a.source() + "|" + a.date(), a -> a, (a, b) -> a));
    Map<String, List<IngestionDayActivity.Flag>> flagsByDay =
        flags.stream().collect(Collectors.groupingBy(f -> f.source() + "|" + f.date()));

    List<SourceFreshness> freshness = new ArrayList<>();
    List<SourceDay> days = new ArrayList<>();
    for (SourceSpec spec : SOURCES) {
      SourceFreshness fresh = freshness(spec, runs, now, zone);
      freshness.add(fresh);
      for (LocalDate day = from; !day.isAfter(to); day = day.plusDays(1)) {
        days.add(
            day(
                spec,
                day,
                today,
                fresh,
                counts,
                starts,
                activityByDay.get(spec.source() + "|" + day),
                flagsByDay.getOrDefault(spec.source() + "|" + day, List.of())));
      }
    }
    return new DataCompleteness(
        from, to, zone.getId(), now, freshness, days, agreement(from, to, sales));
  }

  static SourceFreshness freshness(
      SourceSpec spec, List<IngestionDayActivity.ConnectorRuns> runs, Instant now, ZoneId zone) {
    var primary =
        runs.stream()
            .filter(
                r ->
                    r.source().equals(spec.source())
                        && r.connectorName().equals(spec.primaryConnector()))
            .findFirst()
            .orElse(null);
    Instant lastRun =
        runs.stream()
            .filter(r -> r.source().equals(spec.source()))
            .map(IngestionDayActivity.ConnectorRuns::lastRunAt)
            .filter(Objects::nonNull)
            .max(Comparator.naturalOrder())
            .orElse(null);
    Instant lastSuccess = primary == null ? null : primary.lastSuccessAt();
    boolean stale =
        lastSuccess == null || Duration.between(lastSuccess, now).compareTo(spec.staleAfter()) > 0;
    boolean signIn = primary != null && primary.latestRunNeedsSignIn();
    LocalDate capturedThrough = lastSuccess == null ? null : lastSuccess.atZone(zone).toLocalDate();
    return new SourceFreshness(
        spec.source(),
        lastRun,
        lastSuccess,
        spec.expectedEvery().toMinutes(),
        stale,
        signIn,
        capturedThrough);
  }

  private static SourceDay day(
      SourceSpec spec,
      LocalDate day,
      LocalDate today,
      SourceFreshness fresh,
      Map<String, Long> counts,
      Map<String, LocalDate> starts,
      IngestionDayActivity.Activity activity,
      List<IngestionDayActivity.Flag> flags) {
    List<DatasetDay> datasets = new ArrayList<>();
    for (DatasetSpec dataset : spec.datasets()) {
      long records = counts.getOrDefault(key(spec.source(), dataset.dataset(), day), 0L);
      boolean expected = expected(spec, dataset, day, today, starts);
      boolean missing =
          expected
              && switch (dataset.expectation()) {
                case DAILY -> records == 0;
                case CAPTURED_THROUGH ->
                    fresh.capturedThrough() == null || day.isAfter(fresh.capturedThrough());
                case SPARSE -> false;
              };
      datasets.add(new DatasetDay(dataset.dataset(), records, expected, missing));
    }
    List<Issue> failed =
        flags.stream()
            .filter(f -> failing(f) && !f.closed())
            .map(DataCompletenessAssembly::issue)
            .toList();
    long recovered =
        flags.stream().filter(f -> failing(f) && f.closed()).mapToLong(f -> f.runs()).sum();
    List<Issue> held =
        flags.stream()
            .filter(f -> "NEEDS_REVIEW".equals(f.failureClass()))
            .map(DataCompletenessAssembly::issue)
            .toList();
    long total = datasets.stream().mapToLong(DatasetDay::records).sum();
    boolean anyExpected = datasets.stream().anyMatch(DatasetDay::expected);
    List<String> missing =
        datasets.stream().filter(DatasetDay::missing).map(DatasetDay::dataset).toList();
    DayStatus status;
    String reason;
    if (!failed.isEmpty()) {
      status = DayStatus.FAILED;
      reason = "Open failure: " + types(failed) + ".";
    } else if (!missing.isEmpty()) {
      status = DayStatus.MISSING;
      reason =
          spec.datasets().stream().anyMatch(d -> d.expectation() == Expectation.CAPTURED_THROUGH)
              ? (fresh.capturedThrough() == null
                  ? "Never captured successfully."
                  : "Not captured since " + fresh.capturedThrough() + ".")
              : "Nothing published for " + String.join(", ", missing) + ".";
    } else if (!held.isEmpty()) {
      status = DayStatus.NEEDS_REVIEW;
      reason = "Held or needs review: " + types(held) + ".";
    } else if (!day.isBefore(today)) {
      status = DayStatus.IN_PROGRESS;
      reason = "Trading day not finished.";
    } else if (total > 0) {
      status = DayStatus.COMPLETE;
      reason = "Published.";
    } else if (anyExpected) {
      status = DayStatus.EMPTY;
      reason = "Captured; the source reported no records.";
    } else {
      status = DayStatus.NOT_EXPECTED;
      reason = "Before this source's coverage starts.";
    }
    return new SourceDay(
        spec.source(),
        day,
        status,
        reason,
        activity == null ? 0 : activity.runs(),
        activity == null ? 0 : activity.landed(),
        datasets,
        held,
        failed,
        recovered);
  }

  private static boolean expected(
      SourceSpec spec,
      DatasetSpec dataset,
      LocalDate day,
      LocalDate today,
      Map<String, LocalDate> starts) {
    if (!day.isBefore(today)) return false;
    return switch (dataset.expectation()) {
      case SPARSE -> false;
      case CAPTURED_THROUGH -> true;
      case DAILY -> {
        LocalDate start =
            dataset.fixedStart() != null
                ? dataset.fixedStart()
                : starts.get(spec.source() + "|" + dataset.dataset());
        yield start != null && !day.isBefore(start);
      }
    };
  }

  static List<SalesAgreementDay> agreement(LocalDate from, LocalDate to, List<SalesTotal> sales) {
    Map<LocalDate, Map<String, BigDecimal>> byDay = new HashMap<>();
    sales.forEach(
        s ->
            byDay
                .computeIfAbsent(s.date(), d -> new HashMap<>())
                .merge(s.sourceSystem(), s.total(), BigDecimal::add));
    List<SalesAgreementDay> result = new ArrayList<>();
    for (LocalDate day = from; !day.isAfter(to); day = day.plusDays(1)) {
      Map<String, BigDecimal> totals = byDay.getOrDefault(day, Map.of());
      String basis = totals.containsKey("LIGHTSPEED") ? "LIGHTSPEED" : null;
      if (basis == null && totals.containsKey("LIGHTSPEED_PAYMENTS")) basis = "LIGHTSPEED_PAYMENTS";
      BigDecimal lightspeed = basis == null ? null : totals.get(basis);
      BigDecimal ctb = totals.get("CTB");
      if (lightspeed == null && ctb == null) continue;
      BigDecimal tolerance = lightspeed == null ? null : tolerance(lightspeed);
      BigDecimal difference = lightspeed == null || ctb == null ? null : lightspeed.subtract(ctb);
      boolean conflict = difference != null && difference.abs().compareTo(tolerance) > 0;
      result.add(
          new SalesAgreementDay(day, lightspeed, basis, ctb, difference, tolerance, conflict));
    }
    return result;
  }

  static BigDecimal tolerance(BigDecimal lightspeed) {
    return MIN_SALES_TOLERANCE.max(lightspeed.abs().multiply(SALES_TOLERANCE_SHARE));
  }

  private static boolean failing(IngestionDayActivity.Flag flag) {
    return "RECOVERABLE".equals(flag.failureClass())
        || "NON_RECOVERABLE".equals(flag.failureClass());
  }

  private static Issue issue(IngestionDayActivity.Flag flag) {
    return new Issue(
        flag.type(), flag.failureClass(), flag.connectorName(), flag.runs(), flag.latestRunId());
  }

  private static String types(List<Issue> issues) {
    return issues.stream().map(Issue::type).distinct().sorted().collect(Collectors.joining(", "));
  }

  private static String key(String source, String dataset, LocalDate date) {
    return source + "|" + dataset + "|" + date;
  }
}
