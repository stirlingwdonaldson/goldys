package com.goldys.platform.application;

import com.goldys.platform.auth.*;
import com.goldys.platform.connectors.ctb.CtbInventoryParentRecovery;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class CtbInventoryParentRecoveryApplicationService {
  private final PermissionService permissions;
  private final CtbInventoryParentRecovery recovery;

  public CtbInventoryParentRecoveryApplicationService(
      PermissionService permissions, CtbInventoryParentRecovery recovery) {
    this.permissions = permissions;
    this.recovery = recovery;
  }

  public CtbInventoryParentRecovery.Preview preview(
      UserRole role, CtbInventoryParentRecovery.Request request) {
    permissions.require(role, new ResourceKey("connectors"), PermissionAction.WRITE);
    return recovery.preview(request);
  }

  public CtbInventoryParentRecovery.Result apply(
      UserRole role, UUID actorId, CtbInventoryParentRecovery.Request request, String digest) {
    permissions.require(role, new ResourceKey("connectors"), PermissionAction.WRITE);
    return recovery.apply(request, digest, actorId);
  }
}
