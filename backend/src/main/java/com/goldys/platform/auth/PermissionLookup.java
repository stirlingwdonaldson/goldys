package com.goldys.platform.auth;

@FunctionalInterface
interface PermissionLookup {
  boolean isAllowed(UserRole role, ResourceKey resource, PermissionAction action);
}
