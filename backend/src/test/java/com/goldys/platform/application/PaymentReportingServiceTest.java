package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.goldys.platform.auth.*;
import com.goldys.platform.canonical.CanonicalPaymentQuery;
import com.goldys.platform.semantic.*;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class PaymentReportingServiceTest {
  @Test
  void qualificationRequiresPaymentPermissionBeforeReadingIssues() {
    var permissions = mock(PermissionService.class);
    var qualification = mock(PaymentImportQualification.class);
    var role = new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
    var resource = new ResourceKey("payments.metrics");
    doThrow(AccessDeniedException.forResource("payments.metrics"))
        .when(permissions)
        .require(role, resource, PermissionAction.READ);
    var service =
        new PaymentReportingService(
            mock(PaymentMetricsQuery.class),
            mock(CanonicalPaymentQuery.class),
            permissions,
            qualification);
    var date = LocalDate.of(2026, 10, 1);
    assertThatThrownBy(() -> service.qualification(role, date, date))
        .isInstanceOf(AccessDeniedException.class);
    verifyNoInteractions(qualification);
  }

  @Test
  void returnsQualificationForRequestedRange() {
    var permissions = mock(PermissionService.class);
    var qualification = mock(PaymentImportQualification.class);
    var role = new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
    var from = LocalDate.of(2026, 10, 1);
    var to = from.plusDays(6);
    var result =
        new PaymentImportQualification.Qualification(
            1, List.of(from), false, List.of("Incomplete payment subtotal"), List.of(), 0);
    when(qualification.qualification(from, to)).thenReturn(result);
    var service =
        new PaymentReportingService(
            mock(PaymentMetricsQuery.class),
            mock(CanonicalPaymentQuery.class),
            permissions,
            qualification);
    assertThat(service.qualification(role, from, to)).isEqualTo(result);
    verify(permissions).require(role, new ResourceKey("payments.metrics"), PermissionAction.READ);
  }
}
