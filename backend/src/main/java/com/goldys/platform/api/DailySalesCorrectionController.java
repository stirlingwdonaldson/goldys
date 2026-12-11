package com.goldys.platform.api;

import com.goldys.platform.application.DailySalesCorrectionApplicationService;
import com.goldys.platform.application.DailySalesCorrectionApplicationService.Plan;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reconciliation/daily-sales/lightspeed-correction")
public class DailySalesCorrectionController {
  private final DailySalesCorrectionApplicationService correction;
  private final CurrentUserService currentUser;

  public DailySalesCorrectionController(
      DailySalesCorrectionApplicationService correction, CurrentUserService currentUser) {
    this.correction = correction;
    this.currentUser = currentUser;
  }

  @GetMapping
  Plan plan(
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @AuthenticationPrincipal AccountUserDetails user) {
    return correction.plan(currentUser.roleOf(user), from, to);
  }

  @PostMapping
  Plan apply(
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @AuthenticationPrincipal AccountUserDetails user) {
    return correction.apply(currentUser.roleOf(user), user.email(), from, to);
  }
}
