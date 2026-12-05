package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.ingestion.SftpDeliveryRecovery;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class SftpDeliveryRecoveryApplicationService {
  private final PermissionService permissions;
  private final SftpDeliveryRecovery recovery;

  public SftpDeliveryRecoveryApplicationService(
      PermissionService permissions, SftpDeliveryRecovery recovery) {
    this.permissions = permissions;
    this.recovery = recovery;
  }

  public List<SftpDeliveryRecovery.DeliveryEvidence> evidence(UserRole role, int page) {
    permissions.require(role, new ResourceKey("connectors"), PermissionAction.READ);
    return recovery.evidence(page);
  }

  public SftpDeliveryRecovery.DeliveryDetail detail(UserRole role, UUID deliveryId) {
    permissions.require(role, new ResourceKey("connectors"), PermissionAction.READ);
    return recovery.detail(deliveryId);
  }

  public void authorizeRetry(
      UserRole role, UUID actorId, UUID deliveryId, Long expectedVersion, String reason) {
    permissions.require(role, new ResourceKey("connectors"), PermissionAction.WRITE);
    if (expectedVersion == null || expectedVersion < 0)
      throw new IllegalArgumentException("An exact delivery version is required");
    if (actorId == null || deliveryId == null)
      throw new IllegalArgumentException("An authenticated actor and exact delivery are required");
    if (reason == null || reason.isBlank())
      throw new IllegalArgumentException("A retry reason is required");
    recovery.authorizeRetry(actorId, deliveryId, expectedVersion, reason);
  }
}
