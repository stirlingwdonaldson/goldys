package com.goldys.platform.semantic.catalog;

import com.goldys.platform.semantic.TrustSummary;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;

public record MetricProvenance(
    MetricId metric,
    String definitionVersion,
    TimeRange range,
    TimeGrain grain,
    String sourceDomain,
    Instant dataFreshness,
    List<LocalDate> missingPeriods,
    String calculationVersion,
    TrustSummary trust,
    MetricCoverage coverage) {

  public MetricProvenance(
      MetricId metric,
      String version,
      TimeRange range,
      TimeGrain grain,
      String domain,
      Instant freshness,
      List<LocalDate> missing,
      String calculation,
      TrustSummary trust) {
    this(metric, version, range, grain, domain, freshness, missing, calculation, trust, null);
  }

  public MetricProvenance withCoverage(MetricCoverage value) {
    return new MetricProvenance(
        metric,
        definitionVersion,
        range,
        grain,
        sourceDomain,
        dataFreshness,
        missingPeriods,
        calculationVersion,
        trust,
        value);
  }

  public MetricProvenance(
      MetricId metric,
      String definitionVersion,
      TimeRange range,
      TimeGrain grain,
      String sourceDomain,
      Instant dataFreshness,
      List<LocalDate> missingPeriods,
      String calculationVersion) {
    this(
        metric,
        definitionVersion,
        range,
        grain,
        sourceDomain,
        dataFreshness,
        missingPeriods,
        calculationVersion,
        null);
  }

  public MetricProvenance {
    Objects.requireNonNull(metric, "metric");
    Objects.requireNonNull(definitionVersion, "definitionVersion");
    Objects.requireNonNull(range, "range");
    Objects.requireNonNull(grain, "grain");
    missingPeriods = missingPeriods == null ? List.of() : List.copyOf(missingPeriods);
    Objects.requireNonNull(calculationVersion, "calculationVersion");
  }

  public MetricProvenance withMissingPeriods(List<LocalDate> value) {
    return new MetricProvenance(
        metric,
        definitionVersion,
        range,
        grain,
        sourceDomain,
        dataFreshness,
        value,
        calculationVersion,
        trust,
        coverage);
  }

  public MetricProvenance withTrust(TrustSummary trust) {
    Objects.requireNonNull(trust, "trust");
    Instant freshness = trust.resolvedAt();
    return new MetricProvenance(
        metric,
        definitionVersion,
        range,
        grain,
        sourceDomain,
        freshness,
        missingPeriods,
        calculationVersion,
        trust,
        coverage);
  }
}
