package com.goldys.platform.api;

import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import com.goldys.platform.ingestion.IngestionIncidentService;
import com.goldys.platform.ingestion.IngestionRunHistory;
import com.goldys.platform.ingestion.IngestionRunHistoryService;
import java.time.Instant;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/connectors/runs")
public class IngestionIncidentController {
  private final IngestionIncidentService incidents;
  private final IngestionRunHistoryService history;
  private final CurrentUserService users;

  public IngestionIncidentController(
      IngestionIncidentService incidents,
      IngestionRunHistoryService history,
      CurrentUserService users) {
    this.incidents = incidents;
    this.history = history;
    this.users = users;
  }

  @GetMapping("/history")
  IngestionRunHistory runHistory(
      @RequestParam(defaultValue = "30") int days,
      @RequestParam(required = false) String outcome,
      @AuthenticationPrincipal AccountUserDetails user) {
    return history.history(users.roleOf(user), days, outcome);
  }

  @GetMapping
  IngestionIncidentService.FailurePage failures(
      @RequestParam Instant through,
      @RequestParam(required = false) UUID after,
      @RequestParam(defaultValue = "50") int limit,
      @AuthenticationPrincipal AccountUserDetails user) {
    return incidents.failedRuns(users.roleOf(user), through, after, limit);
  }

  @GetMapping("/{runId}/recovery-candidates")
  IngestionIncidentService.RecoveryPage candidates(
      @PathVariable UUID runId,
      @RequestParam(required = false) UUID after,
      @RequestParam(defaultValue = "50") int limit,
      @AuthenticationPrincipal AccountUserDetails user) {
    return incidents.recoveryCandidates(users.roleOf(user), runId, after, limit);
  }

  @GetMapping("/{runId}")
  IngestionIncidentService.RunEvidence evidence(
      @PathVariable UUID runId, @AuthenticationPrincipal AccountUserDetails user) {
    return incidents.evidence(users.roleOf(user), runId);
  }

  @PostMapping("/{runId}/resolution")
  void resolve(
      @PathVariable UUID runId,
      @RequestBody Resolution request,
      @AuthenticationPrincipal AccountUserDetails user) {
    incidents.resolve(users.roleOf(user), user.id(), runId, request.recoveryRunId());
  }

  @PostMapping("/close-proven")
  IngestionIncidentService.ClosureSummary closeProven(
      @RequestParam(defaultValue = "true") boolean dryRun,
      @AuthenticationPrincipal AccountUserDetails user) {
    return incidents.closeProvenFailures(users.roleOf(user), dryRun);
  }

  public record Resolution(UUID recoveryRunId) {}
}
