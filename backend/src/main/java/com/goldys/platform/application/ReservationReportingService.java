package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.CoversMetric;
import com.goldys.platform.semantic.ReservationMetricsQuery;
import com.goldys.platform.semantic.ReservationSummary;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;

@Service
public class ReservationReportingService {
  private static final ResourceKey RESOURCE = new ResourceKey("reservations.metrics");

  private final ReservationMetricsQuery metrics;
  private final PermissionService permissions;

  public ReservationReportingService(
      ReservationMetricsQuery metrics, PermissionService permissions) {
    this.metrics = metrics;
    this.permissions = permissions;
  }

  public Optional<ReservationSummary> summary(UserRole role, LocalDate date) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return metrics.summary(date);
  }

  public List<ReservationSummary> dailySummaries(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return metrics.dailySummaries(from, to);
  }

  public List<CoversMetric> dailyCovers(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return metrics.dailyCovers(from, to);
  }
}
