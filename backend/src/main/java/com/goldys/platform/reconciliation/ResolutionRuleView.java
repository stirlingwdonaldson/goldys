package com.goldys.platform.reconciliation;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ResolutionRuleView(
    UUID id,
    String entityType,
    String fieldKey,
    String strategy,
    List<String> sourcePriority,
    String customLogic,
    Instant updatedAt,
    String updatedBy,
    java.math.BigDecimal agreementTolerance,
    java.math.BigDecimal agreementTolerancePercent,
    boolean flagDifferences) {
  public ResolutionRuleView(
      UUID id,
      String entityType,
      String fieldKey,
      String strategy,
      List<String> sourcePriority,
      String customLogic,
      Instant updatedAt,
      String updatedBy,
      java.math.BigDecimal agreementTolerance) {
    this(
        id,
        entityType,
        fieldKey,
        strategy,
        sourcePriority,
        customLogic,
        updatedAt,
        updatedBy,
        agreementTolerance,
        null,
        true);
  }

  public ResolutionRuleView(
      UUID id,
      String entityType,
      String fieldKey,
      String strategy,
      List<String> sourcePriority,
      String customLogic,
      Instant updatedAt,
      String updatedBy) {
    this(
        id,
        entityType,
        fieldKey,
        strategy,
        sourcePriority,
        customLogic,
        updatedAt,
        updatedBy,
        new java.math.BigDecimal("0.01"),
        null,
        true);
  }
}
