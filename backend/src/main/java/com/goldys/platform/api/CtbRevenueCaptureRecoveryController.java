package com.goldys.platform.api;

import com.goldys.platform.application.CtbRevenueCaptureRecoveryApplicationService;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/connectors/ctb/revenue-capture-recovery")
public class CtbRevenueCaptureRecoveryController {
  private final CtbRevenueCaptureRecoveryApplicationService recovery;
  private final CurrentUserService currentUser;

  public CtbRevenueCaptureRecoveryController(
      CtbRevenueCaptureRecoveryApplicationService recovery, CurrentUserService currentUser) {
    this.recovery = recovery;
    this.currentUser = currentUser;
  }

  @PostMapping("/preview")
  CtbRevenueCaptureRecoveryApplicationService.Preview preview(
      @RequestBody Request request, @AuthenticationPrincipal AccountUserDetails user) {
    return recovery.preview(currentUser.roleOf(user), request.captureId());
  }

  @PostMapping("/apply")
  CtbRevenueCaptureRecoveryApplicationService.Preview apply(
      @RequestBody Request request, @AuthenticationPrincipal AccountUserDetails user) {
    return recovery.apply(
        currentUser.roleOf(user), user.id(), request.captureId(), request.manifestSha256());
  }

  public record Request(UUID captureId, String manifestSha256) {
    public Request {
      if (captureId == null) throw new IllegalArgumentException("Capture ID is required");
    }
  }
}
