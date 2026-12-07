package com.goldys.platform.api;

import com.goldys.platform.application.ProcessingAttemptEvidenceService;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import com.goldys.platform.ingestion.ScheduledAdmissionAccounting.Schedule;
import java.time.Instant;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/processing-evidence")
public class ProcessingAttemptEvidenceController {
  private final ProcessingAttemptEvidenceService evidence;
  private final CurrentUserService users;

  public ProcessingAttemptEvidenceController(
      ProcessingAttemptEvidenceService evidence, CurrentUserService users) {
    this.evidence = evidence;
    this.users = users;
  }

  @GetMapping("/projections")
  ProcessingAttemptEvidenceService.Page projections(
      @AuthenticationPrincipal AccountUserDetails user,
      @RequestParam Instant from,
      @RequestParam Instant cutoff,
      @RequestParam(defaultValue = "0") int page) {
    return evidence.projections(users.roleOf(user), from, cutoff, page);
  }

  @GetMapping("/admissions")
  ProcessingAttemptEvidenceService.Page admissions(
      @AuthenticationPrincipal AccountUserDetails user,
      @RequestParam Instant from,
      @RequestParam Instant cutoff,
      @RequestParam(defaultValue = "0") int page) {
    return evidence.admissions(users.roleOf(user), from, cutoff, page);
  }

  @GetMapping("/slots")
  ProcessingAttemptEvidenceService.Page slots(
      @AuthenticationPrincipal AccountUserDetails user,
      @RequestParam Schedule schedule,
      @RequestParam Instant from,
      @RequestParam Instant cutoff,
      @RequestParam(defaultValue = "0") int page) {
    return evidence.slots(users.roleOf(user), schedule, from, cutoff, page);
  }
}
