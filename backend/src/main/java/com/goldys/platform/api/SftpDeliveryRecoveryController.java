package com.goldys.platform.api;

import com.goldys.platform.application.SftpDeliveryRecoveryApplicationService;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import com.goldys.platform.ingestion.SftpDeliveryRecovery;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/connectors/sftp-deliveries")
public class SftpDeliveryRecoveryController {
  private final SftpDeliveryRecoveryApplicationService recovery;
  private final CurrentUserService currentUser;

  public SftpDeliveryRecoveryController(
      SftpDeliveryRecoveryApplicationService recovery, CurrentUserService currentUser) {
    this.recovery = recovery;
    this.currentUser = currentUser;
  }

  @GetMapping
  List<SftpDeliveryRecovery.DeliveryEvidence> evidence(
      @RequestParam(defaultValue = "0") int page,
      @AuthenticationPrincipal AccountUserDetails user) {
    return recovery.evidence(currentUser.roleOf(user), page);
  }

  @GetMapping("/{deliveryId}")
  SftpDeliveryRecovery.DeliveryDetail detail(
      @PathVariable UUID deliveryId, @AuthenticationPrincipal AccountUserDetails user) {
    return recovery.detail(currentUser.roleOf(user), deliveryId);
  }

  @PostMapping("/{deliveryId}/retry")
  void authorizeRetry(
      @PathVariable UUID deliveryId,
      @RequestBody RetryAuthorization request,
      @AuthenticationPrincipal AccountUserDetails user) {
    recovery.authorizeRetry(
        currentUser.roleOf(user),
        user.id(),
        deliveryId,
        request.expectedVersion(),
        request.reason());
  }

  public record RetryAuthorization(Long expectedVersion, String reason) {}
}
