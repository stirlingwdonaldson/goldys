package com.goldys.platform.application;

import com.goldys.platform.auth.*;
import com.goldys.platform.semantic.SourceProductRankingQuery;
import org.springframework.stereotype.Service;

@Service
public class SourceProductRankingService {
  private final SourceProductRankingQuery query;
  private final PermissionService permissions;

  public SourceProductRankingService(
      SourceProductRankingQuery query, PermissionService permissions) {
    this.query = query;
    this.permissions = permissions;
  }

  public SourceProductRankingQuery.Result rank(
      UserRole role, SourceProductRankingQuery.Selection selection) {
    permissions.require(role, new ResourceKey("reconciliation.sales"), PermissionAction.READ);
    permissions.require(role, new ResourceKey("sale-items.metrics"), PermissionAction.READ);
    return query.rank(selection);
  }

  /** Export every selected group under the same database snapshot, without page truncation. */
  @org.springframework.transaction.annotation.Transactional(
      readOnly = true,
      isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
  public SourceProductRankingQuery.Result export(
      UserRole role, SourceProductRankingQuery.Selection selection) {
    permissions.require(role, new ResourceKey("reconciliation.sales"), PermissionAction.READ);
    permissions.require(role, new ResourceKey("sale-items.metrics"), PermissionAction.READ);
    return query.export(selection);
  }
}
