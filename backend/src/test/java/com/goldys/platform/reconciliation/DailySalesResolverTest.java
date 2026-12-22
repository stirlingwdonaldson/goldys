package com.goldys.platform.reconciliation;

import static com.goldys.platform.reconciliation.DailySalesResolver.classify;
import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class DailySalesResolverTest {

  private static final LocalDate SEP_13 = LocalDate.of(2026, 9, 13);

  @Test
  void classifiesAgreedConflictAndSingle() {
    assertThat(classify(List.of(st("LIGHTSPEED", "10.00"), st("CTB", "10.00"))))
        .isEqualTo("agreed");
    assertThat(classify(List.of(st("LIGHTSPEED", "10.00"), st("CTB", "10.005"))))
        .isEqualTo("tolerated");
    assertThat(classify(List.of(st("LIGHTSPEED", "10.00"), st("CTB", "12.00"))))
        .isEqualTo("conflict");
    assertThat(classify(List.of(st("LIGHTSPEED", "10.00")))).isEqualTo("single");
  }

  @Test
  void overrideResolvesToThatSource() {
    Optional<DailySalesResolver.Result> r =
        DailySalesResolver.resolve(
            List.of(st("LIGHTSPEED", "27650.66"), st("CTB", "20990.83")),
            Optional.of("CTB"),
            Optional.empty());

    assertThat(r).isPresent();
    assertThat(r.get().resolutionType()).isEqualTo("override");
    assertThat(r.get().authoritativeSource()).isEqualTo("CTB");
    assertThat(r.get().totalSales()).isEqualByComparingTo("20990.83");
    assertThat(r.get().hasConflict()).isFalse();
  }

  @Test
  void agreementResolvesToFirstSourceValue() {
    Optional<DailySalesResolver.Result> r =
        DailySalesResolver.resolve(
            List.of(st("LIGHTSPEED", "9694.80"), st("CTB", "9694.80")),
            Optional.empty(),
            Optional.empty());

    assertThat(r).isPresent();
    assertThat(r.get().resolutionType()).isEqualTo("agreed");
    assertThat(r.get().authoritativeSource()).isEqualTo("agreed");
    assertThat(r.get().totalSales()).isEqualByComparingTo("9694.80");
  }

  @Test
  void conflictWithNoRuleIsUnresolved() {
    Optional<DailySalesResolver.Result> r =
        DailySalesResolver.resolve(
            List.of(st("LIGHTSPEED", "27650.66"), st("CTB", "20990.83")),
            Optional.empty(),
            Optional.empty());

    assertThat(r).isPresent();
    assertThat(r.get().resolutionType()).isEqualTo("conflict");
    assertThat(r.get().totalSales()).isNull();
    assertThat(r.get().hasConflict()).isTrue();
  }

  @Test
  void singleSourceResolvesToThatSource() {
    Optional<DailySalesResolver.Result> r =
        DailySalesResolver.resolve(
            List.of(st("CTB", "20990.83")), Optional.empty(), Optional.empty());

    assertThat(r).isPresent();
    assertThat(r.get().resolutionType()).isEqualTo("single");
    assertThat(r.get().authoritativeSource()).isEqualTo("CTB");
    assertThat(r.get().totalSales()).isEqualByComparingTo("20990.83");
    assertThat(r.get().hasConflict()).isFalse();
  }

  @Test
  void priorityRuleResolvesAConflict() {
    ResolutionRule rule =
        ResolutionRule.create(
            "daily_sales",
            "daily_sales",
            "priority",
            null,
            List.of("CTB"),
            "a@b.com",
            Instant.EPOCH);

    Optional<DailySalesResolver.Result> r =
        DailySalesResolver.resolve(
            List.of(st("LIGHTSPEED", "27650.66"), st("CTB", "20990.83")),
            Optional.empty(),
            Optional.of(rule));

    assertThat(r).isPresent();
    assertThat(r.get().resolutionType()).isEqualTo("rule");
    assertThat(r.get().authoritativeSource()).isEqualTo("CTB");
    assertThat(r.get().totalSales()).isEqualByComparingTo("20990.83");
  }

  @Test
  void emptySourcesResolveToNothing() {
    assertThat(DailySalesResolver.resolve(List.of(), Optional.empty(), Optional.empty())).isEmpty();
  }

  @Test
  void resolvesGstAndNetAlongsideTotalOnAgreement() {
    List<SourceTotal> sources =
        List.of(
            new SourceTotal(
                "LIGHTSPEED",
                new BigDecimal("100.00"),
                new BigDecimal("9.09"),
                new BigDecimal("90.91"),
                Instant.EPOCH),
            new SourceTotal(
                "CTB",
                new BigDecimal("100.00"),
                new BigDecimal("9.09"),
                new BigDecimal("90.91"),
                Instant.EPOCH));

    Optional<DailySalesResolver.Result> result =
        DailySalesResolver.resolve(sources, Optional.empty(), Optional.empty());

    assertThat(result).isPresent();
    assertThat(result.get().totalSales()).isEqualByComparingTo("100.00");
    assertThat(result.get().gst()).isEqualByComparingTo("9.09");
    assertThat(result.get().net()).isEqualByComparingTo("90.91");
  }

  @Test
  void overrideNamingAnAbsentSourceFallsBackToTheRule() {
    Optional<DailySalesResolver.Result> r =
        DailySalesResolver.resolve(
            List.of(st("CTB", "20990.83")), Optional.of("LIGHTSPEED"), Optional.empty());
    assertThat(r).isPresent();
    assertThat(r.get().resolutionType()).isEqualTo("single");
    assertThat(r.get().authoritativeSource()).isEqualTo("CTB");

    var retracted =
        DailySalesResolver.resolve(
                List.of(st("LIGHTSPEED_PAYMENTS", "21766.75"), st("CTB", "21700.00")),
                Optional.of("LIGHTSPEED"),
                Optional.of(lightspeedAuthoritative()))
            .orElseThrow();
    assertThat(retracted.authoritativeSource()).isEqualTo("LIGHTSPEED_PAYMENTS");
    assertThat(retracted.hasConflict()).isFalse();
  }

  @Test
  void lightspeedIsAuthoritativeAndGapsAboveToleranceAreFlaggedNotNulled() {
    var rule = lightspeedAuthoritative();
    var within =
        DailySalesResolver.resolve(
                List.of(st("CTB", "57666.55"), st("LIGHTSPEED", "57200.00")),
                Optional.empty(),
                Optional.of(rule))
            .orElseThrow();
    assertThat(within.authoritativeSource()).isEqualTo("LIGHTSPEED");
    assertThat(within.totalSales()).isEqualByComparingTo("57200.00");
    assertThat(within.resolutionType()).isEqualTo("rule");
    assertThat(within.hasConflict()).isFalse();

    var beyond =
        DailySalesResolver.resolve(
                List.of(st("CTB", "57666.55"), st("LIGHTSPEED", "54545.99")),
                Optional.empty(),
                Optional.of(rule))
            .orElseThrow();
    assertThat(beyond.authoritativeSource()).isEqualTo("LIGHTSPEED");
    assertThat(beyond.totalSales()).isEqualByComparingTo("54545.99");
    assertThat(beyond.hasConflict()).isTrue();
    assertThat(beyond.exceptionStatus()).isEqualTo("conflict");

    var smallDay =
        DailySalesResolver.resolve(
                List.of(st("LIGHTSPEED", "1000.00"), st("CTB", "1049.00")),
                Optional.empty(),
                Optional.of(rule))
            .orElseThrow();
    assertThat(smallDay.hasConflict()).isFalse();
    assertThat(
            DailySalesResolver.resolve(
                    List.of(st("LIGHTSPEED", "1000.00"), st("CTB", "1050.01")),
                    Optional.empty(),
                    Optional.of(rule))
                .orElseThrow()
                .hasConflict())
        .isTrue();
  }

  @Test
  void derivedLightspeedBeatsCtbAndCtbIsOnlyAFallback() {
    var rule = lightspeedAuthoritative();
    var derived =
        DailySalesResolver.resolve(
                List.of(st("CTB", "14000.00"), st("LIGHTSPEED_PAYMENTS", "15752.89")),
                Optional.empty(),
                Optional.of(rule))
            .orElseThrow();
    assertThat(derived.authoritativeSource()).isEqualTo("LIGHTSPEED_PAYMENTS");
    assertThat(derived.hasConflict()).isTrue();

    var headline =
        DailySalesResolver.resolve(
                List.of(
                    st("LIGHTSPEED_PAYMENTS", "100.00"),
                    st("LIGHTSPEED", "100.00"),
                    st("CTB", "100.00")),
                Optional.empty(),
                Optional.of(rule))
            .orElseThrow();
    assertThat(headline.authoritativeSource()).isEqualTo("LIGHTSPEED");

    var unknownLightspeed =
        DailySalesResolver.resolve(
                List.of(
                    new SourceTotal("LIGHTSPEED", null, null, null, Instant.EPOCH),
                    st("CTB", "100.00")),
                Optional.empty(),
                Optional.of(rule))
            .orElseThrow();
    assertThat(unknownLightspeed.authoritativeSource()).isEqualTo("CTB");
    assertThat(unknownLightspeed.hasConflict()).isTrue();

    var ctbOnly =
        DailySalesResolver.resolve(
                List.of(st("CTB", "100.00")), Optional.empty(), Optional.of(rule))
            .orElseThrow();
    assertThat(ctbOnly.resolutionType()).isEqualTo("single");
    assertThat(ctbOnly.hasConflict()).isFalse();
  }

  @Test
  void aRuleThatDoesNotFlagDifferencesStaysQuietUnlessItsPreferredTotalIsUnknown() {
    var rule = lightspeedAuthoritative().withoutFlaggingDifferences();
    var gap =
        DailySalesResolver.resolve(
                List.of(st("CTB", "43110.92"), st("LIGHTSPEED", "43836.40")),
                Optional.empty(),
                Optional.of(rule))
            .orElseThrow();
    assertThat(gap.authoritativeSource()).isEqualTo("LIGHTSPEED");
    assertThat(gap.totalSales()).isEqualByComparingTo("43836.40");
    assertThat(gap.appliedTolerance()).isNull();
    assertThat(gap.hasConflict()).isFalse();

    var unknownOther =
        DailySalesResolver.resolve(
                List.of(
                    new SourceTotal("CTB", null, null, null, Instant.EPOCH),
                    st("LIGHTSPEED_PAYMENTS", "100.00")),
                Optional.empty(),
                Optional.of(rule))
            .orElseThrow();
    assertThat(unknownOther.authoritativeSource()).isEqualTo("LIGHTSPEED_PAYMENTS");
    assertThat(unknownOther.hasConflict()).isFalse();

    var unknownPreferred =
        DailySalesResolver.resolve(
                List.of(
                    new SourceTotal("LIGHTSPEED", null, null, null, Instant.EPOCH),
                    st("CTB", "100.00")),
                Optional.empty(),
                Optional.of(rule))
            .orElseThrow();
    assertThat(unknownPreferred.authoritativeSource()).isEqualTo("CTB");
    assertThat(unknownPreferred.hasConflict()).isTrue();
  }

  private static ResolutionRule lightspeedAuthoritative() {
    return ResolutionRule.create(
        "daily_sales",
        "daily_sales",
        "priority",
        null,
        List.of("LIGHTSPEED", "LIGHTSPEED_PAYMENTS", "CTB"),
        "owner-decision-2026-12-11",
        Instant.EPOCH,
        new BigDecimal("50"),
        new BigDecimal("1"));
  }

  @Test
  void roundingToleranceRequiresPriorityAndIsIndependentOfSourceOrder() {
    var sources = List.of(st("LIGHTSPEED", "100.00"), st("CTB", "100.01"));
    var held =
        DailySalesResolver.resolve(sources, Optional.empty(), Optional.empty()).orElseThrow();
    assertThat(held.hasConflict()).isTrue();
    assertThat(held.totalSales()).isNull();
    var custom =
        ResolutionRule.create(
            "daily_sales",
            "daily_sales",
            "custom",
            "highest",
            List.of(),
            "test@example.com",
            Instant.EPOCH);
    assertThat(
            DailySalesResolver.resolve(sources, Optional.empty(), Optional.of(custom))
                .orElseThrow()
                .hasConflict())
        .isTrue();
    var rule = priority(new BigDecimal("0.01"), "CTB");
    var forward =
        DailySalesResolver.resolve(sources, Optional.empty(), Optional.of(rule)).orElseThrow();
    var reverse =
        DailySalesResolver.resolve(sources.reversed(), Optional.empty(), Optional.of(rule))
            .orElseThrow();
    assertThat(reverse).isEqualTo(forward);
    assertThat(forward.totalSales()).isEqualByComparingTo("100.01");
    assertThat(forward.appliedTolerance()).isEqualByComparingTo("0.01");
    assertThat(forward.authoritativeSource()).isEqualTo("CTB");
    assertThat(forward.net()).isNull();
    assertThat(
            DailySalesResolver.resolve(
                    sources,
                    Optional.empty(),
                    Optional.of(priority(new BigDecimal("0.01"), "ABSENT")))
                .orElseThrow()
                .hasConflict())
        .isTrue();
    var override =
        DailySalesResolver.resolve(sources, Optional.of("LIGHTSPEED"), Optional.of(rule))
            .orElseThrow();
    assertThat(override.totalSales()).isEqualByComparingTo("100");
    assertThat(override.resolutionType()).isEqualTo("override");
    assertThat(override.appliedTolerance()).isNull();
  }

  @Test
  void toleranceUsesFullRangeAndConfiguredThresholdWithoutChangingOtherConflictRules() {

    var sources = List.of(st("A", "100.00"), st("B", "99.99"), st("C", "100.01"));
    assertThat(classify(sources)).isEqualTo("conflict");
    assertThat(classify(sources.reversed())).isEqualTo("conflict");
    var strict =
        DailySalesResolver.resolve(
                sources, Optional.empty(), Optional.of(priority(new BigDecimal("0.01"), "B")))
            .orElseThrow();
    assertThat(strict.appliedTolerance()).isNull();
    var relaxed =
        DailySalesResolver.resolve(
                sources, Optional.empty(), Optional.of(priority(new BigDecimal("0.02"), "B")))
            .orElseThrow();
    assertThat(relaxed.appliedTolerance()).isEqualByComparingTo("0.02");
    assertThat(relaxed.totalSales()).isEqualByComparingTo("99.99");
    var missing =
        List.of(
            new SourceTotal("A", BigDecimal.TEN, null, null, Instant.EPOCH),
            new SourceTotal("B", BigDecimal.TEN, BigDecimal.ZERO, null, Instant.EPOCH));
    assertThat(classify(missing)).isEqualTo("conflict");
  }

  private static ResolutionRule priority(BigDecimal tolerance, String source) {
    return ResolutionRule.create(
        "daily_sales",
        "daily_sales",
        "priority",
        null,
        List.of(source),
        "test@example.com",
        Instant.EPOCH,
        tolerance);
  }

  private static SourceTotal st(String source, String total) {
    return new SourceTotal(source, new BigDecimal(total), null, null, null);
  }
}
