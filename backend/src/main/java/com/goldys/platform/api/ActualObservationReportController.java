package com.goldys.platform.api;

import com.goldys.platform.application.ActualObservationReport;
import com.goldys.platform.application.ActualObservationReportService;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/reports/actual-observations")
public class ActualObservationReportController {
  private final ActualObservationReportService reports;
  private final CurrentUserService currentUser;

  public ActualObservationReportController(
      ActualObservationReportService reports, CurrentUserService currentUser) {
    this.reports = reports;
    this.currentUser = currentUser;
  }

  @GetMapping
  ActualObservationReport report(
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @AuthenticationPrincipal AccountUserDetails user) {
    return reports.cachedReport(currentUser.roleOf(user), from, to);
  }
}
