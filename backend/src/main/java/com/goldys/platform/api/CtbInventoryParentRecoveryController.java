package com.goldys.platform.api;

import com.goldys.platform.application.CtbInventoryParentRecoveryApplicationService;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import com.goldys.platform.connectors.ctb.CtbInventoryParentRecovery;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/connectors/ctb/inventory-parent-recovery")
public class CtbInventoryParentRecoveryController {
  private final CtbInventoryParentRecoveryApplicationService recovery;
  private final CurrentUserService currentUser;

  public CtbInventoryParentRecoveryController(
      CtbInventoryParentRecoveryApplicationService recovery, CurrentUserService currentUser) {
    this.recovery = recovery;
    this.currentUser = currentUser;
  }

  @PostMapping("/preview")
  CtbInventoryParentRecovery.Preview preview(
      @RequestBody CtbInventoryParentRecovery.Request request,
      @AuthenticationPrincipal AccountUserDetails user) {
    return recovery.preview(currentUser.roleOf(user), request);
  }

  @PostMapping("/apply")
  CtbInventoryParentRecovery.Result apply(
      @RequestBody Apply request, @AuthenticationPrincipal AccountUserDetails user) {
    return recovery.apply(
        currentUser.roleOf(user), user.id(), request.record(), request.approvedPreviewSha256());
  }

  public record Apply(CtbInventoryParentRecovery.Request record, String approvedPreviewSha256) {
    public Apply {
      if (record == null) throw new IllegalArgumentException("Recovery record is required");
    }
  }
}
