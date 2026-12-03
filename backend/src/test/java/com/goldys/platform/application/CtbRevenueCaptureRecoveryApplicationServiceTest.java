package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.goldys.platform.auth.*;
import com.goldys.platform.canonical.CtbRevenueCapturePublisher;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class CtbRevenueCaptureRecoveryApplicationServiceTest {
  @Test
  void deniedRecoveryCannotReadOrMutateCapture() {
    var permissions = mock(PermissionService.class);
    var captures = mock(CtbRevenueCapturePublisher.class);
    var role = new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
    doThrow(AccessDeniedException.forResource("connectors"))
        .when(permissions)
        .require(role, new ResourceKey("connectors"), PermissionAction.WRITE);
    var service =
        new CtbRevenueCaptureRecoveryApplicationService(
            permissions,
            captures,
            mock(com.goldys.platform.connectors.ctb.CtbRevenueCaptureRecovery.class));
    assertThatThrownBy(() -> service.preview(role, UUID.randomUUID()))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(
            () -> service.apply(role, UUID.randomUUID(), UUID.randomUUID(), "0".repeat(64)))
        .isInstanceOf(AccessDeniedException.class);
    verifyNoInteractions(captures);
  }
}
