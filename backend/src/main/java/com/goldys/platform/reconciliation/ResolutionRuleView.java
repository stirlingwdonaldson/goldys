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
    String updatedBy) {}
