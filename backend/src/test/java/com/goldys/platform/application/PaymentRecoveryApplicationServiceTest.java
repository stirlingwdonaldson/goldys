package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.goldys.platform.auth.*;
import com.goldys.platform.connectors.lightspeed.LightspeedPaymentRecovery;
import com.goldys.platform.ingestion.PaymentImportIssues;
import com.goldys.platform.ingestion.RawLedgerQuery;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class PaymentRecoveryApplicationServiceTest {
  @Test
  void deniedMaintenanceNeverReadsEvidenceOrAttemptsPublication() {
    var permissions = mock(PermissionService.class);
    var issues = mock(PaymentImportIssues.class);
    var recovery = mock(LightspeedPaymentRecovery.class);
    var raw = mock(RawLedgerQuery.class);
    var service = new PaymentRecoveryApplicationService(permissions, issues, recovery, raw);
    var role = new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
    doThrow(AccessDeniedException.forResource("connectors"))
        .when(permissions)
        .require(any(), any(), any());
    UUID id = UUID.randomUUID();

    assertThatThrownBy(() -> service.outstanding(role, 10))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> service.rejections(role, id))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> service.correct(role, id, new byte[0]))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> service.retry(role, id)).isInstanceOf(AccessDeniedException.class);
    verifyNoInteractions(issues, recovery, raw);
  }
}
