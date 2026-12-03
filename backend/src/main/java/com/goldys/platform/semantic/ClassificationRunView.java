package com.goldys.platform.semantic;

import java.time.Instant;
import java.util.UUID;

public record ClassificationRunView(
    UUID id,
    String kind,
    String status,
    Integer productCount,
    Instant startedAt,
    Instant finishedAt,
    String errorMessage) {}
