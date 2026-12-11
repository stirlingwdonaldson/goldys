package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.connectors.lightspeed.LightspeedSplitTenderCorrection;
import org.springframework.stereotype.Service;

@Service
public class LightspeedSplitTenderCorrectionApplicationService {
  private static final ResourceKey RESOURCE = new ResourceKey("connectors");
  private final PermissionService permissions;
  private final LightspeedSplitTenderCorrection correction;

  public LightspeedSplitTenderCorrectionApplicationService(
      PermissionService permissions, LightspeedSplitTenderCorrection correction) {
    this.permissions = permissions;
    this.correction = correction;
  }

  public LightspeedSplitTenderCorrection.Preview preview(UserRole role) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    return correction.preview();
  }

  public LightspeedSplitTenderCorrection.Result apply(UserRole role, String approvedSha256) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    return correction.apply(approvedSha256);
  }
}
