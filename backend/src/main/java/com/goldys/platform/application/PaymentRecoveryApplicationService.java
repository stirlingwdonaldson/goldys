package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.connectors.lightspeed.LightspeedPaymentRecovery;
import com.goldys.platform.ingestion.PaymentImportIssues;
import com.goldys.platform.ingestion.RawLedgerQuery;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class PaymentRecoveryApplicationService {
  private final PermissionService permissions;
  private final PaymentImportIssues issues;
  private final LightspeedPaymentRecovery recovery;
  private final RawLedgerQuery raw;

  public PaymentRecoveryApplicationService(
      PermissionService permissions,
      PaymentImportIssues issues,
      LightspeedPaymentRecovery recovery,
      RawLedgerQuery raw) {
    this.permissions = permissions;
    this.issues = issues;
    this.recovery = recovery;
    this.raw = raw;
  }

  public List<PaymentImportIssues.HeldReport> outstanding(UserRole role, int limit) {
    requireWrite(role);
    return issues.outstanding(limit);
  }

  public List<PaymentImportIssues.RowRejection> rejections(UserRole role, UUID rawId) {
    requireWrite(role);
    return issues.unresolvedRows(rawId);
  }

  public UUID correct(UserRole role, UUID originalRawId, byte[] correctedBody) {
    requireWrite(role);
    return recovery.recover(originalRawId, correctedBody);
  }

  public UUID retry(UserRole role, UUID rawId) {
    requireWrite(role);
    return recovery.recover(rawId, raw.paymentReport(rawId).bytes());
  }

  private void requireWrite(UserRole role) {
    permissions.require(role, new ResourceKey("connectors"), PermissionAction.WRITE);
  }
}
