package com.goldys.platform.api;

import static org.mockito.Mockito.*;

import com.goldys.platform.application.SftpDeliveryRecoveryApplicationService;
import com.goldys.platform.auth.*;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class SftpDeliveryRecoveryControllerTest {
  @Test
  void retryUsesAuthenticatedActorAndDoesNotInvokeSourceAcquisition() {
    var recovery = mock(SftpDeliveryRecoveryApplicationService.class);
    var users = mock(CurrentUserService.class);
    var controller = new SftpDeliveryRecoveryController(recovery, users);
    UUID actor = UUID.randomUUID();
    UUID delivery = UUID.randomUUID();
    var user =
        new AccountUserDetails(actor, "owner@example.test", "", "Owner", "ALL", "OWNER", true);
    var role = new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
    when(users.roleOf(user)).thenReturn(role);

    controller.authorizeRetry(
        delivery, new SftpDeliveryRecoveryController.RetryAuthorization(9L, "Reviewed hold"), user);

    verify(recovery).authorizeRetry(role, actor, delivery, 9L, "Reviewed hold");
    verifyNoMoreInteractions(recovery);
  }
}
