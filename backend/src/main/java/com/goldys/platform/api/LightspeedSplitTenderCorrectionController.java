package com.goldys.platform.api;

import com.goldys.platform.application.LightspeedSplitTenderCorrectionApplicationService;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import com.goldys.platform.connectors.lightspeed.LightspeedSplitTenderCorrection;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/connectors/lightspeed/split-tender-correction")
public class LightspeedSplitTenderCorrectionController {
  private final LightspeedSplitTenderCorrectionApplicationService correction;
  private final CurrentUserService currentUser;

  public LightspeedSplitTenderCorrectionController(
      LightspeedSplitTenderCorrectionApplicationService correction,
      CurrentUserService currentUser) {
    this.correction = correction;
    this.currentUser = currentUser;
  }

  @PostMapping("/preview")
  LightspeedSplitTenderCorrection.Preview preview(
      @AuthenticationPrincipal AccountUserDetails user) {
    return correction.preview(currentUser.roleOf(user));
  }

  @PostMapping("/apply")
  LightspeedSplitTenderCorrection.Result apply(
      @RequestParam("approvedPreviewSha256") String approvedSha256,
      @AuthenticationPrincipal AccountUserDetails user) {
    return correction.apply(currentUser.roleOf(user), approvedSha256);
  }
}
