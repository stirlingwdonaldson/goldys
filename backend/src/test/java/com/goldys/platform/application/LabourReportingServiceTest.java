package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.goldys.platform.auth.AccessDeniedException;
import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.LabourMetric;
import com.goldys.platform.semantic.LabourMetricsQuery;
import com.goldys.platform.semantic.catalog.MetricId;
import com.goldys.platform.semantic.catalog.MetricPoint;
import com.goldys.platform.semantic.catalog.MetricProvenance;
import com.goldys.platform.semantic.catalog.MetricQuery;
import com.goldys.platform.semantic.catalog.MetricQueryService;
import com.goldys.platform.semantic.catalog.MetricSeries;
import com.goldys.platform.semantic.catalog.TimeGrain;
import com.goldys.platform.semantic.catalog.TimeSeriesResult;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class LabourReportingServiceTest {

  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  private static final LocalDate FROM = LocalDate.of(2026, 9, 20);
  private static final LocalDate TO = LocalDate.of(2026, 9, 20);

  @Test
  void summaryRequiresHoursAndCostPermissions() {
    PermissionService permissions = mock(PermissionService.class);
    org.mockito.Mockito.doThrow(AccessDeniedException.forResource("labour.hours"))
        .when(permissions)
        .require(any(), any(), any());

    LabourReportingService service =
        new LabourReportingService(
            mock(MetricQueryService.class),
            permissions,
            mock(com.goldys.platform.semantic.LabourMetricsQuery.class),
            mock(com.goldys.platform.semantic.LabourPercentQuery.class),
            mock(com.goldys.platform.semantic.StaffShiftQuery.class));

    assertThatThrownBy(() -> service.summary(OWNER, FROM, TO))
        .isInstanceOf(AccessDeniedException.class);
  }

  @Test
  void namedShiftsNeedTheirOwnPermissionAndABoundedRange() {
    PermissionService permissions = mock(PermissionService.class);
    var staffShifts = mock(com.goldys.platform.semantic.StaffShiftQuery.class);
    LabourReportingService service =
        new LabourReportingService(
            mock(MetricQueryService.class),
            permissions,
            mock(LabourMetricsQuery.class),
            mock(com.goldys.platform.semantic.LabourPercentQuery.class),
            staffShifts);

    assertThat(service.shifts(OWNER, FROM, TO).shifts()).isEmpty();
    verify(permissions).require(OWNER, new ResourceKey("labour.shifts"), PermissionAction.READ);
    assertThatThrownBy(() -> service.shifts(OWNER, TO, FROM.minusDays(1)))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> service.shifts(OWNER, FROM, FROM.plusYears(1).plusDays(1)))
        .isInstanceOf(IllegalArgumentException.class);

    org.mockito.Mockito.clearInvocations(staffShifts);
    org.mockito.Mockito.doThrow(AccessDeniedException.forResource("labour.shifts"))
        .when(permissions)
        .require(OWNER, new ResourceKey("labour.shifts"), PermissionAction.READ);
    assertThatThrownBy(() -> service.shifts(OWNER, FROM, TO))
        .isInstanceOf(AccessDeniedException.class);
    org.mockito.Mockito.verifyNoInteractions(staffShifts);
  }

  @Test
  void summaryComputesCrossDomainMetrics() {
    LabourMetricsQuery labour = mock(LabourMetricsQuery.class);
    when(labour.dailyLabour(FROM, TO))
        .thenReturn(
            List.of(
                new LabourMetric(
                    FROM,
                    "FOH",
                    new BigDecimal("8"),
                    new BigDecimal("7.5"),
                    null,
                    new BigDecimal("200.00"),
                    "DEPUTY",
                    false),
                new LabourMetric(
                    FROM,
                    "BOH",
                    new BigDecimal("6"),
                    new BigDecimal("6"),
                    null,
                    new BigDecimal("150.00"),
                    "DEPUTY",
                    false)));

    MetricQueryService metrics =
        metricService(
            MetricId.LABOUR_SCHEDULED_HOURS, new BigDecimal("14.00"),
            MetricId.LABOUR_ACTUAL_HOURS, new BigDecimal("13.50"),
            MetricId.LABOUR_COST, new BigDecimal("350.00"),
            MetricId.LABOUR_HOURS_VARIANCE, new BigDecimal("0.50"),
            MetricId.RESERVATIONS_COVERS, new BigDecimal("310"),
            MetricId.SALES_GROSS, new BigDecimal("10000.00"));

    PermissionService permissions = mock(PermissionService.class);
    LabourReportingService service =
        new LabourReportingService(
            metrics,
            permissions,
            mock(com.goldys.platform.semantic.LabourMetricsQuery.class),
            mock(com.goldys.platform.semantic.LabourPercentQuery.class),
            mock(com.goldys.platform.semantic.StaffShiftQuery.class));

    LabourReportingService.LabourSummary summary = service.summary(OWNER, FROM, TO);

    assertThat(summary.actualHours()).isEqualByComparingTo(new BigDecimal("13.50"));
    assertThat(summary.labourCost()).isEqualByComparingTo(new BigDecimal("350.00"));
    assertThat(summary.hoursPerCover()).isEqualByComparingTo(new BigDecimal("0.0435"));
    assertThat(summary.labourCostPerCover()).isEqualByComparingTo(new BigDecimal("1.1290"));
    assertThat(summary.fohLabourCostPercent()).isEqualByComparingTo(new BigDecimal("0.0200"));
    assertThat(summary.bohLabourCostPercent()).isEqualByComparingTo(new BigDecimal("0.0150"));
    assertThat(summary.notices())
        .anyMatch(n -> n.contains("pending shifts and unpublished draft rosters are excluded"))
        .anyMatch(n -> n.startsWith("FOH/BOH % use the owner's team mapping"))
        .noneMatch(n -> n.contains("pending shifts may be included"))
        .noneMatch(n -> n.contains("without FOH/BOH regrouping"));

    verify(permissions).require(OWNER, new ResourceKey("labour.hours"), PermissionAction.READ);
    verify(permissions).require(OWNER, new ResourceKey("labour.cost"), PermissionAction.READ);
  }

  @Test
  void missingCostYieldsNullLabourCostMetrics() {
    LabourMetricsQuery labour = mock(LabourMetricsQuery.class);
    when(labour.dailyLabour(FROM, TO))
        .thenReturn(
            List.of(
                new LabourMetric(
                    FROM,
                    "FOH",
                    new BigDecimal("8"),
                    new BigDecimal("7.5"),
                    null,
                    null,
                    "DEPUTY",
                    false)));

    MetricQueryService metrics =
        metricService(
            MetricId.LABOUR_SCHEDULED_HOURS, new BigDecimal("14.00"),
            MetricId.LABOUR_ACTUAL_HOURS, new BigDecimal("13.50"),
            MetricId.LABOUR_COST, null,
            MetricId.LABOUR_HOURS_VARIANCE, new BigDecimal("0.50"),
            MetricId.RESERVATIONS_COVERS, new BigDecimal("310"),
            MetricId.SALES_GROSS, new BigDecimal("10000.00"));

    LabourReportingService service =
        new LabourReportingService(
            metrics,
            mock(PermissionService.class),
            mock(com.goldys.platform.semantic.LabourMetricsQuery.class),
            mock(com.goldys.platform.semantic.LabourPercentQuery.class),
            mock(com.goldys.platform.semantic.StaffShiftQuery.class));

    LabourReportingService.LabourSummary summary = service.summary(OWNER, FROM, TO);

    assertThat(summary.labourCost()).isNull();
    assertThat(summary.labourCostPerCover()).isNull();
    assertThat(summary.fohLabourCostPercent()).isNull();
  }

  @Test
  void zeroCoversYieldsNullPerCoverMetrics() {
    LabourMetricsQuery labour = mock(LabourMetricsQuery.class);
    when(labour.dailyLabour(FROM, TO)).thenReturn(List.of());

    MetricQueryService metrics =
        metricService(
            MetricId.LABOUR_SCHEDULED_HOURS, new BigDecimal("14.00"),
            MetricId.LABOUR_ACTUAL_HOURS, new BigDecimal("13.50"),
            MetricId.LABOUR_COST, new BigDecimal("350.00"),
            MetricId.LABOUR_HOURS_VARIANCE, new BigDecimal("0.50"),
            MetricId.RESERVATIONS_COVERS, BigDecimal.ZERO,
            MetricId.SALES_GROSS, new BigDecimal("10000.00"));

    LabourReportingService service =
        new LabourReportingService(
            metrics,
            mock(PermissionService.class),
            mock(com.goldys.platform.semantic.LabourMetricsQuery.class),
            mock(com.goldys.platform.semantic.LabourPercentQuery.class),
            mock(com.goldys.platform.semantic.StaffShiftQuery.class));

    LabourReportingService.LabourSummary summary = service.summary(OWNER, FROM, TO);

    assertThat(summary.hoursPerCover()).isNull();
    assertThat(summary.labourCostPerCover()).isNull();
  }

  private static MetricQueryService metricService(Object... idValues) {
    MetricQueryService metrics = mock(MetricQueryService.class);
    when(metrics.query(any()))
        .thenAnswer(
            inv -> {
              MetricQuery query = inv.getArgument(0);
              for (int i = 0; i < idValues.length; i += 2) {
                if (idValues[i] == query.metric()) {
                  return series(query, (BigDecimal) idValues[i + 1]);
                }
              }
              BigDecimal value =
                  switch (query.metric()) {
                    case LABOUR_HOURS_PER_COVER ->
                        ratio(idValues, MetricId.LABOUR_ACTUAL_HOURS, MetricId.RESERVATIONS_COVERS);
                    case LABOUR_COST_PER_COVER ->
                        ratio(idValues, MetricId.LABOUR_COST, MetricId.RESERVATIONS_COVERS);
                    case LABOUR_FOH_PERCENT ->
                        find(idValues, MetricId.LABOUR_COST) == null
                            ? null
                            : new BigDecimal("0.0200");
                    case LABOUR_BOH_PERCENT ->
                        find(idValues, MetricId.LABOUR_COST) == null
                            ? null
                            : new BigDecimal("0.0150");
                    default -> throw new AssertionError("unexpected metric " + query.metric());
                  };
              assertThat(query.grain()).isEqualTo(TimeGrain.TOTAL);
              return series(query, value);
            });
    return metrics;
  }

  private static BigDecimal find(Object[] values, MetricId id) {
    for (int i = 0; i < values.length; i += 2)
      if (values[i] == id) return (BigDecimal) values[i + 1];
    return null;
  }

  private static BigDecimal ratio(Object[] values, MetricId a, MetricId b) {
    BigDecimal n = find(values, a), d = find(values, b);
    return n == null || d == null || d.signum() == 0
        ? null
        : n.divide(d, 4, java.math.RoundingMode.HALF_UP);
  }

  private static TimeSeriesResult series(MetricQuery query, BigDecimal value) {
    MetricProvenance provenance =
        new MetricProvenance(
            query.metric(),
            "1",
            query.range(),
            TimeGrain.DAY,
            "resolved_labour_day",
            Instant.EPOCH,
            List.of(),
            "1");
    return new TimeSeriesResult(
        query.metric(),
        List.of(new MetricSeries(null, List.of(new MetricPoint(query.range().from(), value)))),
        List.of(),
        provenance);
  }
}
