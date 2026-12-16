package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.semantic.PlatformFigureComparison;
import com.goldys.platform.semantic.PlatformFigureQuery;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class PlatformFigureService {
  static final ResourceKey RESOURCE = new ResourceKey("platform.figures");

  private final PermissionService permissions;
  private final PlatformFigureQuery figures;
  private final VenueClock clock;

  public PlatformFigureService(
      PermissionService permissions, PlatformFigureQuery figures, VenueClock clock) {
    this.permissions = permissions;
    this.figures = figures;
    this.clock = clock;
  }

  public List<PlatformFigureComparison> compare(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    Window window = window(from, to);
    return figures.compare(window.start(), window.end());
  }

  public List<PlatformFigureQuery.InvoiceLineMismatch> invoiceLineMismatches(
      UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    Window window = window(from, to);
    return figures.invoiceLineMismatches(window.start(), window.end());
  }

  private record Window(LocalDate start, LocalDate end) {}

  private Window window(LocalDate from, LocalDate to) {
    LocalDate today = clock.today();
    LocalDate end = to == null ? today : to;
    LocalDate start = from == null ? end.minusDays(13) : from;
    long days = ChronoUnit.DAYS.between(start, end) + 1;
    if (days < 1 || days > PlatformFigureQuery.MAX_DAYS || end.isAfter(today)) {
      throw new IllegalArgumentException(
          "Choose a past or current window of 1 to " + PlatformFigureQuery.MAX_DAYS + " days");
    }
    return new Window(start, end);
  }
}
