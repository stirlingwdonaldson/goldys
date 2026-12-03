package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.canonical.CanonicalDeletedSaleQuery;
import com.goldys.platform.semantic.DataPage;
import com.goldys.platform.semantic.DeletedSaleDay;
import com.goldys.platform.semantic.DeletedSaleMetricsQuery;
import com.goldys.platform.semantic.DeletedSaleRow;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class DeletedSaleReportingService {
  private static final ResourceKey RESOURCE = new ResourceKey("deleted-sales.metrics");

  private final DeletedSaleMetricsQuery metrics;
  private final CanonicalDeletedSaleQuery deletedSales;
  private final PermissionService permissions;

  public DeletedSaleReportingService(
      DeletedSaleMetricsQuery metrics,
      CanonicalDeletedSaleQuery deletedSales,
      PermissionService permissions) {
    this.metrics = metrics;
    this.deletedSales = deletedSales;
    this.permissions = permissions;
  }

  public List<DeletedSaleDay> dailyTotals(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return metrics.dailyTotals(from, to);
  }

  public DataPage<DeletedSaleRow> list(
      UserRole role, String saleNumber, LocalDate from, LocalDate to, int page, int size) {
    return list(
        role,
        saleNumber,
        from,
        to,
        page,
        size,
        new com.goldys.platform.semantic.RecordSort("tradingDate", "desc"));
  }

  public DataPage<DeletedSaleRow> list(
      UserRole role,
      String saleNumber,
      LocalDate from,
      LocalDate to,
      int page,
      int size,
      com.goldys.platform.semantic.RecordSort sort) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return deletedSales.page(saleNumber, from, to, page, size, sort);
  }
}
