package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.semantic.DataCompleteness;
import com.goldys.platform.semantic.DataCompletenessQuery;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import org.springframework.stereotype.Service;

@Service
public class DataCompletenessService {
  static final ResourceKey RESOURCE = new ResourceKey("connectors.completeness");

  private final PermissionService permissions;
  private final DataCompletenessQuery completeness;
  private final VenueClock clock;

  public DataCompletenessService(
      PermissionService permissions, DataCompletenessQuery completeness, VenueClock clock) {
    this.permissions = permissions;
    this.completeness = completeness;
    this.clock = clock;
  }

  public DataCompleteness completeness(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    LocalDate today = clock.today();
    LocalDate end = to == null ? today : to;
    LocalDate start = from == null ? end.minusDays(13) : from;
    long days = ChronoUnit.DAYS.between(start, end) + 1;
    if (days < 1 || days > DataCompletenessQuery.MAX_DAYS || end.isAfter(today)) {
      throw new IllegalArgumentException(
          "Choose a past or current window of 1 to " + DataCompletenessQuery.MAX_DAYS + " days");
    }
    return completeness.completeness(start, end);
  }
}
