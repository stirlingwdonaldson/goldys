package com.goldys.platform.semantic.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.goldys.platform.application.TrustService;
import com.goldys.platform.canonical.CanonicalDailySalesQuery;
import com.goldys.platform.config.FreshnessProperties;
import com.goldys.platform.reconciliation.DailySalesOverrideService;
import com.goldys.platform.reconciliation.ResolutionRuleService;
import com.goldys.platform.semantic.ConnectorHealth;
import com.goldys.platform.semantic.ConnectorHealthQuery;
import com.goldys.platform.semantic.FreshnessState;
import com.goldys.platform.semantic.ResolutionState;
import com.goldys.platform.semantic.ResolutionStateQuery;
import com.goldys.platform.semantic.TrustQuery;
import com.goldys.platform.semantic.TrustState;
import com.goldys.platform.semantic.TrustSummary;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

class MetricQueryServiceImplTest {

  private static final TimeRange RANGE =
      new TimeRange(LocalDate.of(2026, 9, 7), LocalDate.of(2026, 9, 7), Calendar.CALENDAR);

  private final TrustQuery trustQuery = mock(TrustQuery.class);
  private static final java.time.Clock CLOCK =
      java.time.Clock.fixed(
          Instant.parse("2026-09-10T02:00:00Z"), java.time.ZoneId.of("Australia/Melbourne"));

  @Test
  void anAbsentOpenTradingDayIsNotReportedAsMissing() {
    LocalDate today = LocalDate.of(2026, 9, 10);
    LocalDate gap = today.minusDays(1);
    TimeRange range = new TimeRange(today.minusDays(3), today.plusDays(1), Calendar.CALENDAR);
    MetricExecutor executor = mock(MetricExecutor.class);
    when(executor.ids()).thenReturn(Set.of(MetricId.SALES_NET));
    when(trustQuery.trustFor(MetricId.SALES_NET, range))
        .thenReturn(
            new TrustSummary(
                TrustState.INCOMPLETE,
                FreshnessState.UNKNOWN,
                null,
                null,
                null,
                Duration.ofHours(6)));
    var coverage =
        new MetricCoverage(
            range.from(),
            range.to(),
            List.of(range.from(), range.from().plusDays(1)),
            List.of(),
            List.of(gap, today, today.plusDays(1)));
    MetricQuery query = new MetricQuery(MetricId.SALES_NET, range, TimeGrain.TOTAL, Set.of(), null);
    when(executor.evaluate(query))
        .thenReturn(
            new TimeSeriesResult(
                MetricId.SALES_NET,
                List.of(),
                List.of(coverage.notices().getFirst(), "Source note"),
                new MetricProvenance(
                        MetricId.SALES_NET,
                        "1",
                        range,
                        TimeGrain.TOTAL,
                        "sales",
                        null,
                        coverage.missingDates(),
                        "1")
                    .withCoverage(coverage)));

    MetricResult result =
        new MetricQueryServiceImpl(new MetricCatalog(), List.of(executor), trustQuery, CLOCK)
            .query(query);

    assertThat(result.provenance().coverage().absentDates()).containsExactly(gap);
    assertThat(result.provenance().missingPeriods()).containsExactly(gap);
    assertThat(result.notices())
        .contains("Source note")
        .anyMatch(n -> n.contains("1 day(s) without a resolved record"))
        .noneMatch(n -> n.contains("3 day(s) without"));
  }

  @Test
  void enrichesTheResultWithTrustAndResolvedFreshness() {
    MetricExecutor executor = mock(MetricExecutor.class);
    when(executor.ids()).thenReturn(Set.of(MetricId.SALES_GROSS));
    TrustSummary summary =
        new TrustSummary(
            TrustState.VERIFIED,
            FreshnessState.FRESH,
            "lightspeed",
            Instant.parse("2026-09-13T06:00:00Z"),
            Instant.parse("2026-09-12T06:00:00Z"),
            Duration.ofHours(6));
    when(trustQuery.trustFor(MetricId.SALES_GROSS, RANGE)).thenReturn(summary);

    MetricQuery query = new MetricQuery(MetricId.SALES_GROSS, RANGE, TimeGrain.DAY, Set.of(), null);
    MetricResult executorResult =
        new TimeSeriesResult(
            MetricId.SALES_GROSS,
            List.of(new MetricSeries(null, List.of(new MetricPoint(RANGE.from(), null)))),
            List.of(),
            new MetricProvenance(
                    MetricId.SALES_GROSS,
                    "1",
                    RANGE,
                    TimeGrain.DAY,
                    "resolved_daily_sales",
                    Instant.EPOCH,
                    List.of(),
                    "1")
                .withCoverage(
                    new MetricCoverage(
                        RANGE.from(), RANGE.to(), List.of(), List.of(RANGE.from()), List.of())));
    when(executor.evaluate(query)).thenReturn(executorResult);

    MetricQueryService service =
        new MetricQueryServiceImpl(new MetricCatalog(), List.of(executor), trustQuery, CLOCK);

    MetricResult result = service.query(query);

    assertThat(result.provenance().coverage()).isSameAs(executorResult.provenance().coverage());
    assertThat(result.provenance().trust()).isSameAs(summary);
    assertThat(result.provenance().trust()).isNotNull();
    assertThat(result.provenance().dataFreshness())
        .isEqualTo(Instant.parse("2026-09-13T06:00:00Z"));
    verify(executor).evaluate(query);
  }

  @Test
  void receiptTimeDoesNotMasqueradeAsResolvedEvidenceTime() {
    MetricExecutor executor = mock(MetricExecutor.class);
    when(executor.ids()).thenReturn(Set.of(MetricId.SALES_GROSS));
    TrustSummary summary =
        new TrustSummary(
            TrustState.INCOMPLETE,
            FreshnessState.UNKNOWN,
            null,
            null,
            Instant.parse("2026-09-12T06:00:00Z"),
            Duration.ofHours(6));
    when(trustQuery.trustFor(MetricId.SALES_GROSS, RANGE)).thenReturn(summary);

    MetricQuery query = new MetricQuery(MetricId.SALES_GROSS, RANGE, TimeGrain.DAY, Set.of(), null);
    MetricResult executorResult =
        new TimeSeriesResult(
            MetricId.SALES_GROSS,
            List.of(new MetricSeries(null, List.of(new MetricPoint(RANGE.from(), null)))),
            List.of(),
            new MetricProvenance(
                MetricId.SALES_GROSS,
                "1",
                RANGE,
                TimeGrain.DAY,
                "resolved_daily_sales",
                Instant.EPOCH,
                List.of(),
                "1"));
    when(executor.evaluate(query)).thenReturn(executorResult);

    MetricQueryService service =
        new MetricQueryServiceImpl(new MetricCatalog(), List.of(executor), trustQuery, CLOCK);

    MetricResult result = service.query(query);

    assertThat(result.provenance().trust()).isSameAs(summary);
    assertThat(result.provenance().dataFreshness()).isNull();
  }

  @Test
  void rejectsAnUnknownMetric() {
    MetricQueryService service =
        new MetricQueryServiceImpl(new MetricCatalog(), List.of(), trustQuery, CLOCK);
    assertThatThrownBy(
            () -> service.query(new MetricQuery(null, RANGE, TimeGrain.DAY, Set.of(), null)))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void derivedMetricQueryDoesNotThrowAndCarriesTrust() {
    MetricId metric = MetricId.SALES_AVERAGE_SPEND_PER_COVER;

    ResolutionStateQuery resolution = mock(ResolutionStateQuery.class);
    when(resolution.states(any(), any(), any()))
        .thenReturn(List.of(new ResolutionState(RANGE.from(), "agreed", "pos", Instant.EPOCH)));
    ConnectorHealthQuery connectors = mock(ConnectorHealthQuery.class);
    when(connectors.health())
        .thenReturn(List.of(new ConnectorHealth("pos", "pos", Instant.now(), "SUCCESS")));
    TrustService trustService =
        new TrustService(
            resolution,
            connectors,
            new FreshnessProperties(Map.of(), Map.of()),
            new MetricCatalog(),
            mock(CanonicalDailySalesQuery.class),
            mock(DailySalesOverrideService.class),
            mock(ResolutionRuleService.class));

    MetricExecutor executor = mock(MetricExecutor.class);
    when(executor.ids()).thenReturn(Set.of(metric));
    MetricQuery query = new MetricQuery(metric, RANGE, TimeGrain.DAY, Set.of(), null);
    MetricResult executorResult =
        new TimeSeriesResult(
            metric,
            List.of(new MetricSeries(null, List.of(new MetricPoint(RANGE.from(), null)))),
            List.of(),
            new MetricProvenance(
                metric, "1", RANGE, TimeGrain.DAY, "derived", Instant.EPOCH, List.of(), "1"));
    when(executor.evaluate(query)).thenReturn(executorResult);

    MetricQueryService service =
        new MetricQueryServiceImpl(new MetricCatalog(), List.of(executor), trustService, CLOCK);

    MetricResult result = service.query(query);

    assertThat(result.provenance().trust()).isNotNull();
  }

  @Test
  void rejectsAnInvalidGrain() {
    MetricExecutor executor = mock(MetricExecutor.class);
    when(executor.ids()).thenReturn(Set.of(MetricId.INVENTORY_STOCK_ON_HAND));
    MetricQueryService service =
        new MetricQueryServiceImpl(new MetricCatalog(), List.of(executor), trustQuery, CLOCK);

    assertThatThrownBy(
            () ->
                service.query(
                    new MetricQuery(
                        MetricId.INVENTORY_STOCK_ON_HAND, RANGE, TimeGrain.MONTH, Set.of(), null)))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("grain");
  }

  @Test
  void rejectsADimensionNotAllowedForTheMetric() {
    MetricExecutor executor = mock(MetricExecutor.class);
    when(executor.ids()).thenReturn(Set.of(MetricId.SALES_GROSS));
    MetricQueryService service =
        new MetricQueryServiceImpl(new MetricCatalog(), List.of(executor), trustQuery, CLOCK);

    assertThatThrownBy(
            () ->
                service.query(
                    new MetricQuery(
                        MetricId.SALES_GROSS,
                        RANGE,
                        TimeGrain.DAY,
                        Set.of(Dimension.DEPARTMENT),
                        null)))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("dimension");
  }
}
