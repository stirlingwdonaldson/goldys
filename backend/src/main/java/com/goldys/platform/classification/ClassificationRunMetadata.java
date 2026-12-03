package com.goldys.platform.classification;

import java.time.Instant;
import java.util.UUID;

record ClassificationRunMetadata(
    UUID id,
    ClassificationRunKind kind,
    ClassificationRunStatus status,
    Integer productCount,
    Instant startedAt,
    Instant finishedAt,
    String errorMessage) {}
