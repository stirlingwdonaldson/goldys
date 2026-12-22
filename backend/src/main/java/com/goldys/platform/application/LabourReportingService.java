package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.LabourPercentQuery;
import com.goldys.platform.semantic.PendingLabour;
import com.goldys.platform.semantic.StaffShift;
import com.goldys.platform.semantic.StaffShiftQuery;
import com.goldys.platform.semantic.catalog.Calendar;
import com.goldys.platform.semantic.catalog.MetricId;
import com.goldys.platform.semantic.catalog.MetricQueryService;
import com.goldys.platform.semantic.catalog.TimeRange;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class LabourReportingService {
  private static final ResourceKey RESOURCE_HOURS = new ResourceKey("labour.hours");
  private static final ResourceKey RESOURCE_COST = new ResourceKey("labour.cost");

  private static final ResourceKey RESOURCE_SHIFTS = new ResourceKey("labour.shifts");

  private final MetricQueryService metrics;
  private final PermissionService permissions;
  private final com.goldys.platform.semantic.LabourMetricsQuery labour;
  private final LabourPercentQuery percent;
  private final StaffShiftQuery staffShifts;

  public LabourReportingService(
      MetricQueryService metrics,
      PermissionService permissions,
      com.goldys.platform.semantic.LabourMetricsQuery labour,
      LabourPercentQuery percent,
      StaffShiftQuery staffShifts) {
    this.metrics = metrics;
    this.permissions = permissions;
    this.labour = labour;
    this.percent = percent;
    this.staffShifts = staffShifts;
  }

  public StaffShifts shifts(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE_SHIFTS, PermissionAction.READ);
    requireRange(from, to);
    return new StaffShifts(from.toString(), to.toString(), staffShifts.shifts(from, to));
  }

  private static void requireRange(LocalDate from, LocalDate to) {
    if (to.isBefore(from)) throw new IllegalArgumentException("to is before from");
    if (from.plusYears(1).isBefore(to)) throw new IllegalArgumentException("range over a year");
  }

  public LabourPercent percent(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE_HOURS, PermissionAction.READ);
    permissions.require(role, RESOURCE_COST, PermissionAction.READ);
    permissions.require(role, new ResourceKey("reconciliation.sales"), PermissionAction.READ);
    requireRange(from, to);
    return LabourPercent.of(from, to, percent.days(from, to), labour.pendingLabour(from, to));
  }

  public LabourSummary summary(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE_HOURS, PermissionAction.READ);
    permissions.require(role, RESOURCE_COST, PermissionAction.READ);

    permissions.require(role, new ResourceKey("reconciliation.sales"), PermissionAction.READ);
    permissions.require(role, new ResourceKey("reservations.metrics"), PermissionAction.READ);
    PeriodMetricReader reader =
        new PeriodMetricReader(metrics, new TimeRange(from, to, Calendar.CALENDAR));
    BigDecimal scheduled = reader.value(MetricId.LABOUR_SCHEDULED_HOURS);
    BigDecimal actual = reader.value(MetricId.LABOUR_ACTUAL_HOURS);
    BigDecimal cost = reader.value(MetricId.LABOUR_COST);
    BigDecimal variance = reader.value(MetricId.LABOUR_HOURS_VARIANCE);
    BigDecimal hoursPerCover = reader.value(MetricId.LABOUR_HOURS_PER_COVER);
    BigDecimal costPerCover = reader.value(MetricId.LABOUR_COST_PER_COVER);
    BigDecimal foh = reader.value(MetricId.LABOUR_FOH_PERCENT);
    BigDecimal boh = reader.value(MetricId.LABOUR_BOH_PERCENT);
    List<String> notices = new java.util.ArrayList<>(reader.notices());
    notices.add(
        "Wages only; super and other employment costs excluded pending source-basis confirmation");
    notices.add(
        "Per-cover figures use stated party size of attended bookings, not verified actual arrivals");
    notices.add(
        "Tanda source observations from 23 November 2026: pending shifts and unpublished draft rosters are excluded; paid leave cost is included without hours. Days with open or incomplete shifts show known totals only; zero source costs are not an assurance of complete payroll.");
    notices.add(
        "FOH/BOH % use the owner's team mapping: FOH is FOH Managers, Bar, Floor and Bussy; BOH is Kitchen Managers, Kitchen and KP; Admin is in neither.");
    return new LabourSummary(
        from.toString(),
        to.toString(),
        scheduled,
        actual,
        cost,
        variance,
        hoursPerCover,
        costPerCover,
        foh,
        boh,
        List.copyOf(notices),
        labour.dailyLabour(from, to.plusDays(14)),
        labour.pendingLabour(from, to));
  }

  public record LabourSummary(
      String from,
      String to,
      BigDecimal scheduledHours,
      BigDecimal actualHours,
      BigDecimal labourCost,
      BigDecimal variance,
      BigDecimal hoursPerCover,
      BigDecimal labourCostPerCover,
      BigDecimal fohLabourCostPercent,
      BigDecimal bohLabourCostPercent,
      List<String> notices,
      List<com.goldys.platform.semantic.LabourMetric> days,
      List<PendingLabour> pending) {}

  public record StaffShifts(String from, String to, List<StaffShift> shifts) {}
}
