package com.goldys.platform.auth;

public record StaffProfileSummary(
    String displayName, String department, String seniority, boolean mustChangePassword) {}
