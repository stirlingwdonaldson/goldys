package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.goldys.platform.auth.*;
import com.goldys.platform.ingestion.SftpDeliveryRecovery;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class SftpDeliveryRecoveryApplicationServiceTest {
  private final PermissionService permissions = mock(PermissionService.class);
  private final SftpDeliveryRecovery recovery = mock(SftpDeliveryRecovery.class);
  private final SftpDeliveryRecoveryApplicationService service =
      new SftpDeliveryRecoveryApplicationService(permissions, recovery);
  private final UserRole role = new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  private final UUID actor = UUID.randomUUID();
  private final UUID delivery = UUID.randomUUID();

  @Test
  void evidenceRequiresReadAndReturnsOnlyTheRequestedPage() {
    when(recovery.evidence(3)).thenReturn(List.of());
    assertThat(service.evidence(role, 3)).isEmpty();
    var order = inOrder(permissions, recovery);
    order.verify(permissions).require(role, new ResourceKey("connectors"), PermissionAction.READ);
    order.verify(recovery).evidence(3);
    verifyNoMoreInteractions(recovery);
  }

  @Test
  void deniedReadCannotInspectDeliveryEvidence() {
    doThrow(AccessDeniedException.forResource("connectors"))
        .when(permissions)
        .require(role, new ResourceKey("connectors"), PermissionAction.READ);
    assertThatThrownBy(() -> service.evidence(role, 0)).isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> service.detail(role, delivery))
        .isInstanceOf(AccessDeniedException.class);
    verifyNoInteractions(recovery);
  }

  @Test
  void detailRequiresReadBeforeLoadingExactDelivery() {
    service.detail(role, delivery);
    var order = inOrder(permissions, recovery);
    order.verify(permissions).require(role, new ResourceKey("connectors"), PermissionAction.READ);
    order.verify(recovery).detail(delivery);
    verifyNoMoreInteractions(recovery);
  }

  @Test
  void deniedWriteCannotAuthorizeRetryEvenWithMalformedInput() {
    doThrow(AccessDeniedException.forResource("connectors"))
        .when(permissions)
        .require(any(), any(), any());
    assertThatThrownBy(() -> service.authorizeRetry(role, actor, delivery, null, ""))
        .isInstanceOf(AccessDeniedException.class);
    verifyNoInteractions(recovery);
  }

  @Test
  void retryDelegatesExactVersionAuthenticatedActorAndReasonAfterWriteAuthorization() {
    service.authorizeRetry(role, actor, delivery, 7L, "Reviewed exact retained delivery");
    var order = inOrder(permissions, recovery);
    order.verify(permissions).require(role, new ResourceKey("connectors"), PermissionAction.WRITE);
    order.verify(recovery).authorizeRetry(actor, delivery, 7L, "Reviewed exact retained delivery");
    verifyNoMoreInteractions(recovery);
  }

  @Test
  void retryRequiresAnExplicitVersionAndNonblankReason() {
    assertThatThrownBy(() -> service.authorizeRetry(role, actor, delivery, null, "Reviewed"))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> service.authorizeRetry(role, actor, delivery, -1L, "Reviewed"))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> service.authorizeRetry(role, actor, delivery, 1L, " \n"))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> service.authorizeRetry(role, actor, delivery, 1L, null))
        .isInstanceOf(IllegalArgumentException.class);
    verifyNoInteractions(recovery);
  }

  @Test
  void retryCannotProceedWithoutAuthenticatedActorOrExactDelivery() {
    assertThatThrownBy(() -> service.authorizeRetry(role, null, delivery, 1L, "Reviewed"))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> service.authorizeRetry(role, actor, null, 1L, "Reviewed"))
        .isInstanceOf(IllegalArgumentException.class);
    verifyNoInteractions(recovery);
  }

  @Test
  void coreStateOrVersionRejectionIsPreservedWithoutRetrying() {
    doThrow(new IllegalArgumentException("Delivery cannot be reopened"))
        .when(recovery)
        .authorizeRetry(actor, delivery, 2L, "Reviewed");
    assertThatThrownBy(() -> service.authorizeRetry(role, actor, delivery, 2L, "Reviewed"))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessage("Delivery cannot be reopened");
    verify(recovery).authorizeRetry(actor, delivery, 2L, "Reviewed");
    verifyNoMoreInteractions(recovery);
  }
}
