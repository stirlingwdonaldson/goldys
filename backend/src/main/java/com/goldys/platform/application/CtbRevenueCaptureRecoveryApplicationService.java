package com.goldys.platform.application;

import com.goldys.platform.auth.*;
import com.goldys.platform.canonical.CtbRevenueCapturePublisher;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class CtbRevenueCaptureRecoveryApplicationService {
  private final PermissionService permissions;
  private final CtbRevenueCapturePublisher captures;
  private final com.goldys.platform.connectors.ctb.CtbRevenueCaptureRecovery evidence;

  public CtbRevenueCaptureRecoveryApplicationService(
      PermissionService permissions,
      CtbRevenueCapturePublisher captures,
      com.goldys.platform.connectors.ctb.CtbRevenueCaptureRecovery evidence) {
    this.permissions = permissions;
    this.captures = captures;
    this.evidence = evidence;
  }

  public Preview preview(UserRole role, UUID capture) {
    permissions.require(role, new ResourceKey("connectors"), PermissionAction.WRITE);
    return Preview.from(captures.preview(capture));
  }

  public Preview apply(UserRole role, UUID actor, UUID capture, String manifestSha256) {
    permissions.require(role, new ResourceKey("connectors"), PermissionAction.WRITE);
    return Preview.from(captures.recover(capture, manifestSha256, actor, evidence.load(capture)));
  }

  public record Preview(
      UUID captureId,
      String manifestSha256,
      String status,
      java.util.List<UUID> rawIds,
      boolean retryable) {
    private static Preview from(CtbRevenueCapturePublisher.RecoveryPreview value) {
      return new Preview(
          value.captureId(),
          value.manifestSha256(),
          value.status(),
          value.rawIds(),
          value.retryable());
    }
  }
}
