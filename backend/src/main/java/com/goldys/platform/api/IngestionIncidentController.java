package com.goldys.platform.api;

import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import com.goldys.platform.ingestion.IngestionIncidentService;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/connectors/runs")
public class IngestionIncidentController {
  private final IngestionIncidentService incidents;
  private final CurrentUserService users;

  public IngestionIncidentController(IngestionIncidentService incidents, CurrentUserService users) {
    this.incidents = incidents;
    this.users = users;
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

  public record Resolution(UUID recoveryRunId) {}
}
