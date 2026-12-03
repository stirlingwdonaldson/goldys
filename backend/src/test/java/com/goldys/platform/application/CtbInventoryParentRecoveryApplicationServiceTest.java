package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.goldys.platform.auth.*;
import com.goldys.platform.connectors.ctb.CtbInventoryParentRecovery;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class CtbInventoryParentRecoveryApplicationServiceTest {
  @Test
  void deniedRecoveryCannotReadRetainedPagesOrPublish() {
    var permissions = mock(PermissionService.class);
    var recovery = mock(CtbInventoryParentRecovery.class);
    var role = new UserRole(new DepartmentCode("ALL"), new SeniorityCode("STAFF"));
    doThrow(AccessDeniedException.forResource("connectors"))
        .when(permissions)
        .require(role, new ResourceKey("connectors"), PermissionAction.WRITE);
    var service = new CtbInventoryParentRecoveryApplicationService(permissions, recovery);
    var request = new CtbInventoryParentRecovery.Request(UUID.randomUUID(), "0".repeat(64));
    assertThatThrownBy(() -> service.preview(role, request))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> service.apply(role, UUID.randomUUID(), request, "0".repeat(64)))
        .isInstanceOf(AccessDeniedException.class);
    verifyNoInteractions(recovery);
  }
}
