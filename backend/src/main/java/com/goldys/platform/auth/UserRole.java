package com.goldys.platform.auth;

import java.util.Objects;

public record UserRole(DepartmentCode department, SeniorityCode seniority) {
  public UserRole {
    Objects.requireNonNull(department, "department");
    Objects.requireNonNull(seniority, "seniority");
  }
}
