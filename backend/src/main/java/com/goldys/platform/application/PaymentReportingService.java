package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.canonical.CanonicalPaymentQuery;
import com.goldys.platform.semantic.DataPage;
import com.goldys.platform.semantic.PaymentImportQualification;
import com.goldys.platform.semantic.PaymentMetricsQuery;
import com.goldys.platform.semantic.PaymentMix;
import com.goldys.platform.semantic.PaymentRow;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class PaymentReportingService {
  private static final ResourceKey RESOURCE = new ResourceKey("payments.metrics");

  private final PaymentMetricsQuery metrics;
  private final CanonicalPaymentQuery payments;
  private final PermissionService permissions;
  private final PaymentImportQualification qualification;

  public PaymentReportingService(
      PaymentMetricsQuery metrics,
      CanonicalPaymentQuery payments,
      PermissionService permissions,
      PaymentImportQualification qualification) {
    this.metrics = metrics;
    this.payments = payments;
    this.permissions = permissions;
    this.qualification = qualification;
  }

  public PaymentImportQualification.Qualification qualification(
      UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    new com.goldys.platform.semantic.catalog.TimeRange(
        from, to, com.goldys.platform.semantic.catalog.Calendar.CALENDAR);
    return qualification.qualification(from, to);
  }

  public List<PaymentMix> dailyMix(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return metrics.dailyMix(from, to);
  }

  public DataPage<PaymentRow> list(
      UserRole role,
      String paymentType,
      String saleNumber,
      LocalDate from,
      LocalDate to,
      int page,
      int size) {
    return list(
        role,
        paymentType,
        saleNumber,
        from,
        to,
        page,
        size,
        new com.goldys.platform.semantic.RecordSort("tradingDate", "desc"));
  }

  public DataPage<PaymentRow> list(
      UserRole role,
      String paymentType,
      String saleNumber,
      LocalDate from,
      LocalDate to,
      int page,
      int size,
      com.goldys.platform.semantic.RecordSort sort) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return payments.page(paymentType, saleNumber, from, to, page, size, sort);
  }
}
