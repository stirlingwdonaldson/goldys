package com.goldys.platform.reconciliation;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

final class DailySalesResolver {
  private static final BigDecimal ONE_CENT = new BigDecimal("0.01");

  private DailySalesResolver() {}

  record Result(
      String resolutionType,
      String authoritativeSource,
      BigDecimal totalSales,
      BigDecimal gst,
      BigDecimal net,
      BigDecimal appliedTolerance,
      boolean flagged) {
    Result(String type, String source, BigDecimal totalSales, BigDecimal gst, BigDecimal net) {
      this(type, source, totalSales, gst, net, null, false);
    }

    Result(
        String type,
        String source,
        BigDecimal totalSales,
        BigDecimal gst,
        BigDecimal net,
        BigDecimal appliedTolerance) {
      this(type, source, totalSales, gst, net, appliedTolerance, false);
    }

    boolean hasConflict() {
      return flagged || "conflict".equals(resolutionType);
    }

    String exceptionStatus() {
      return flagged ? "conflict" : resolutionType;
    }
  }

  static Optional<Result> resolve(
      List<SourceTotal> sources, Optional<String> overrideSource, Optional<ResolutionRule> rule) {
    if (overrideSource.isPresent()) {
      Optional<Result> pinned =
          sources.stream()
              .filter(s -> s.sourceSystem().equals(overrideSource.get()))
              .findFirst()
              .map(s -> result("override", s.sourceSystem(), s));
      if (pinned.isPresent()) {
        return pinned;
      }
    }
    if (sources.isEmpty()) {
      return Optional.empty();
    }
    if (sources.size() > 1 && rule.filter(DailySalesResolver::authoritative).isPresent()) {
      return Optional.of(authoritative(sources, rule.get()));
    }
    BigDecimal tolerance = rule.map(ResolutionRule::agreementTolerance).orElse(ONE_CENT);
    String status = classify(sources, tolerance);
    if ("single".equals(status)) {
      SourceTotal s = sources.get(0);
      return Optional.of(result("single", s.sourceSystem(), s));
    }
    if ("tolerated".equals(status)) {

      return rule.filter(r -> "priority".equals(r.strategy()))
          .flatMap(r -> RuleEvaluator.resolve(r, toMetrics(sources)))
          .flatMap(
              chosen -> sources.stream().filter(s -> s.sourceSystem().equals(chosen)).findFirst())
          .map(
              s ->
                  new Result(
                      "rule",
                      s.sourceSystem(),
                      s.totalSales(),
                      s.gstTotal(),
                      s.netTotal(),
                      tolerance))
          .or(() -> Optional.of(new Result("conflict", null, null, null, null)));
    }
    if ("agreed".equals(status)) {
      SourceTotal s = sources.get(0);
      return Optional.of(result("agreed", "agreed", s));
    }
    if (rule.isPresent()) {
      Optional<String> chosen = RuleEvaluator.resolve(rule.get(), toMetrics(sources));
      if (chosen.isPresent()) {
        return sources.stream()
            .filter(s -> s.sourceSystem().equals(chosen.get()))
            .findFirst()
            .map(s -> result("rule", s.sourceSystem(), s));
      }
    }
    return Optional.of(new Result(status, null, null, null, null));
  }

  private static boolean authoritative(ResolutionRule rule) {
    return "priority".equals(rule.strategy())
        && (rule.agreementTolerancePercent() != null || !rule.flagDifferences())
        && rule.sourcePriority() != null;
  }

  private static Result authoritative(List<SourceTotal> sources, ResolutionRule rule) {
    Optional<SourceTotal> chosen =
        rule.sourcePriority().stream()
            .flatMap(
                name ->
                    sources.stream()
                        .filter(s -> s.sourceSystem().equals(name) && s.totalSales() != null))
            .findFirst();
    if (chosen.isEmpty()) {
      return new Result("conflict", null, null, null, null);
    }
    SourceTotal c = chosen.get();
    if (!rule.flagDifferences()) {
      return new Result(
          "rule",
          c.sourceSystem(),
          c.totalSales(),
          c.gstTotal(),
          c.netTotal(),
          null,
          preferredTotalUnknown(sources, rule, c));
    }
    BigDecimal tolerance = gapTolerance(rule, c.totalSales());
    boolean flagged =
        sources.stream()
            .filter(s -> s != c)
            .anyMatch(
                s ->
                    s.totalSales() == null
                        || s.totalSales().subtract(c.totalSales()).abs().compareTo(tolerance) > 0);
    return new Result(
        "rule", c.sourceSystem(), c.totalSales(), c.gstTotal(), c.netTotal(), null, flagged);
  }

  private static boolean preferredTotalUnknown(
      List<SourceTotal> sources, ResolutionRule rule, SourceTotal chosen) {
    return rule.sourcePriority().stream()
        .takeWhile(name -> !name.equals(chosen.sourceSystem()))
        .anyMatch(name -> sources.stream().anyMatch(s -> s.sourceSystem().equals(name)));
  }

  static BigDecimal gapTolerance(ResolutionRule rule, BigDecimal authoritativeTotal) {
    BigDecimal floor =
        rule.agreementTolerance() == null ? BigDecimal.ZERO : rule.agreementTolerance();
    BigDecimal share =
        authoritativeTotal
            .abs()
            .multiply(rule.agreementTolerancePercent())
            .divide(new BigDecimal("100"), 4, java.math.RoundingMode.HALF_UP);
    return floor.max(share);
  }

  private static Result result(String type, String source, SourceTotal s) {
    return new Result(type, source, s.totalSales(), s.gstTotal(), s.netTotal());
  }

  static String classify(List<SourceTotal> sources) {
    return classify(sources, ONE_CENT);
  }

  private static String classify(List<SourceTotal> sources, BigDecimal tolerance) {
    if (sources.size() < 2) return "single";
    boolean within =
        withinRange(sources.stream().map(SourceTotal::totalSales).toList(), tolerance)
            && withinRange(sources.stream().map(SourceTotal::gstTotal).toList(), tolerance)
            && withinRange(sources.stream().map(SourceTotal::netTotal).toList(), tolerance);
    if (!within) return "conflict";
    boolean exact =
        withinRange(sources.stream().map(SourceTotal::totalSales).toList(), BigDecimal.ZERO)
            && withinRange(sources.stream().map(SourceTotal::gstTotal).toList(), BigDecimal.ZERO)
            && withinRange(sources.stream().map(SourceTotal::netTotal).toList(), BigDecimal.ZERO);
    return exact ? "agreed" : "tolerated";
  }

  private static boolean withinRange(List<BigDecimal> values, BigDecimal tolerance) {
    long known = values.stream().filter(java.util.Objects::nonNull).count();
    if (known == 0) return true;
    if (known != values.size()) return false;
    BigDecimal minimum = values.stream().min(BigDecimal::compareTo).orElseThrow();
    BigDecimal maximum = values.stream().max(BigDecimal::compareTo).orElseThrow();
    return maximum.subtract(minimum).compareTo(tolerance) <= 0;
  }

  static boolean withinCent(BigDecimal a, BigDecimal b) {
    if (a == null || b == null) {
      return a == b;
    }
    return a.subtract(b).abs().compareTo(ONE_CENT) <= 0;
  }

  private static List<SourceMetric> toMetrics(List<SourceTotal> sources) {
    return sources.stream()
        .map(s -> new SourceMetric(s.sourceSystem(), s.totalSales(), s.recordedAt()))
        .toList();
  }
}
