package com.goldys.platform.auth;

import org.springframework.stereotype.Component;

@Component
class JpaPermissionLookup implements PermissionLookup {
  private final PermissionRepository repository;

  JpaPermissionLookup(PermissionRepository repository) {
    this.repository = repository;
  }

  @Override
  public boolean isAllowed(UserRole role, ResourceKey resource, PermissionAction action) {
    return repository
        .findByDepartmentAndSeniorityAndResource(
            role.department().value(), role.seniority().value(), resource.value())
        .map(
            permission ->
                action == PermissionAction.READ ? permission.canRead() : permission.canWrite())
        .orElse(false);
  }
}
