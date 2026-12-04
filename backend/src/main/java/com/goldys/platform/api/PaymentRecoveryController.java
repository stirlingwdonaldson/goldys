package com.goldys.platform.api;

import com.goldys.platform.application.PaymentRecoveryApplicationService;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import com.goldys.platform.ingestion.PaymentImportIssues;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/connectors/lightspeed/payment-recovery")
public class PaymentRecoveryController {
  private final PaymentRecoveryApplicationService recovery;
  private final CurrentUserService currentUser;

  public PaymentRecoveryController(
      PaymentRecoveryApplicationService recovery, CurrentUserService currentUser) {
    this.recovery = recovery;
    this.currentUser = currentUser;
  }

  @GetMapping
  List<PaymentImportIssues.HeldReport> outstanding(
      @RequestParam(defaultValue = "50") int limit,
      @AuthenticationPrincipal AccountUserDetails user) {
    return recovery.outstanding(currentUser.roleOf(user), limit);
  }

  @GetMapping("/{rawId}")
  List<PaymentImportIssues.RowRejection> rejections(
      @PathVariable UUID rawId, @AuthenticationPrincipal AccountUserDetails user) {
    return recovery.rejections(currentUser.roleOf(user), rawId);
  }

  @PostMapping(value = "/{rawId}/correct", consumes = "application/json")
  Result correct(
      @PathVariable UUID rawId,
      @RequestBody byte[] correctedEnvelope,
      @AuthenticationPrincipal AccountUserDetails user) {
    return new Result(recovery.correct(currentUser.roleOf(user), rawId, correctedEnvelope));
  }

  @PostMapping("/{rawId}/retry")
  Result retry(@PathVariable UUID rawId, @AuthenticationPrincipal AccountUserDetails user) {
    return new Result(recovery.retry(currentUser.roleOf(user), rawId));
  }

  public record Result(UUID correctionRawId) {}
}
