package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.goldys.platform.auth.*;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.semantic.MissingDataStatus;
import com.goldys.platform.semantic.catalog.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class ActualObservationReportServiceTest {
  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  private final MetricQueryService metrics = mock(MetricQueryService.class);
  private final MetricCatalog catalog = new MetricCatalog();
  private final PermissionService permissions = mock(PermissionService.class);
  private final ActualObservationReportService service =
      new ActualObservationReportService(
          metrics,
          catalog,
          permissions,
          VenueClock.fixed(ZoneId.of("Australia/Melbourne"), Instant.parse("2026-12-01T14:00:00Z")),
          new ReportCache(new org.springframework.cache.support.NoOpCacheManager()));

  @BeforeEach
  void responses() {
    when(metrics.query(any())).thenAnswer(inv -> result(inv.getArgument(0)));
  }

  private TimeSeriesResult result(MetricQuery query) {
    LocalDate from = query.range().from();
    var points =
        query.grain() == TimeGrain.TOTAL
            ? List.of(new MetricPoint(from, new BigDecimal("987.6543")))
            : List.of(
                new MetricPoint(from, BigDecimal.ZERO),
                new MetricPoint(from.plusDays(1), null, MissingDataStatus.UNRESOLVED));
    return new TimeSeriesResult(
        query.metric(),
        List.of(new MetricSeries(null, points)),
        List.of("Retained source qualification"),
        new MetricProvenance(
                query.metric(),
                "test-definition",
                query.range(),
                query.grain(),
                "resolved_test",
                null,
                List.of(from.plusDays(1)),
                "test-calculation")
            .withCoverage(
                new MetricCoverage(
                    from,
                    query.range().to(),
                    List.of(from),
                    List.of(from.plusDays(1)),
                    List.of())));
  }

  @Test
  void usesExactSelectedDayAndTotalQueriesAndPreservesNullZeroStatusAndProvenance() {
    LocalDate from = LocalDate.parse("2026-11-29"), to = LocalDate.parse("2026-12-02");
    var report = service.report(OWNER, from, to);
    assertThat(report.rows()).hasSize(5);
    assertThat(report.from()).isEqualTo(from);
    assertThat(report.to()).isEqualTo(to);
    assertThat(report.status()).isEqualTo("LIVE_QUALIFIED");
    assertThat(report.timezone()).isEqualTo("Australia/Melbourne");
    assertThat(report.generatedAt()).isEqualTo(Instant.parse("2026-12-01T14:00:00Z"));
    assertThat(report.notices()).anyMatch(n -> n.contains("today or future"));
    for (var row : report.rows()) {
      assertThat(row.daily())
          .isEqualTo(
              result(
                  new MetricQuery(
                      row.daily().metric(),
                      new TimeRange(
                          from, to, com.goldys.platform.semantic.catalog.Calendar.CALENDAR),
                      TimeGrain.DAY,
                      java.util.Set.of(),
                      null)));
      assertThat(row.total().series().getFirst().points().getFirst().value())
          .isEqualByComparingTo("987.6543");
      assertThat(row.daily().series().getFirst().points().getFirst().status())
          .isEqualTo(MissingDataStatus.ZERO);
      assertThat(row.daily().series().getFirst().points().getLast().value()).isNull();
      assertThat(row.daily().series().getFirst().points().getLast().status())
          .isEqualTo(MissingDataStatus.UNRESOLVED);
      assertThat(row.total().notices()).contains("Retained source qualification");
      verify(metrics)
          .query(
              new MetricQuery(
                  row.total().metric(),
                  new TimeRange(from, to, com.goldys.platform.semantic.catalog.Calendar.CALENDAR),
                  TimeGrain.TOTAL,
                  java.util.Set.of(),
                  null));
    }
    verify(metrics, times(10)).query(any());
  }

  @ParameterizedTest
  @ValueSource(strings = {"2024-02-29", "2026-04-05", "2026-10-04", "2026-12-31"})
  void arbitraryCalendarBoundariesAnd366DaysRemainInclusive(String date) {
    var from = LocalDate.parse(date);
    for (int days : new int[] {1, 3, 7, 100, 366}) {
      var report = service.report(OWNER, from, from.plusDays(days - 1));
      assertThat(report.to()).isEqualTo(from.plusDays(days - 1));
      assertThat(report.rows().getFirst().total().provenance().range().from()).isEqualTo(from);
    }
  }

  @Test
  void invalidRangesAreRejectedBeforeAnyRead() {
    var from = LocalDate.parse("2024-01-01");
    assertThatThrownBy(() -> service.report(OWNER, from, from.plusDays(366)))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> service.report(OWNER, from, from.minusDays(1)))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> service.report(OWNER, null, from))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> service.report(OWNER, from, null))
        .isInstanceOf(IllegalArgumentException.class);
    verifyNoInteractions(metrics, permissions);
  }

  @ParameterizedTest
  @ValueSource(strings = {"reconciliation.sales", "payments.metrics", "inventory.cost"})
  void everyResourceIsAuthorizedBeforeReadingAnyMetric(String denied) {
    doThrow(new AccessDeniedException("denied"))
        .when(permissions)
        .require(OWNER, new ResourceKey(denied), PermissionAction.READ);
    var from = LocalDate.parse("2026-11-29");
    assertThatThrownBy(() -> service.report(OWNER, from, from))
        .isInstanceOf(AccessDeniedException.class);
    verifyNoInteractions(metrics);
  }
}
