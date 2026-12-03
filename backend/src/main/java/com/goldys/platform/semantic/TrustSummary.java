package com.goldys.platform.semantic;

import java.time.Duration;
import java.time.Instant;

public record TrustSummary(
    TrustState state,
    FreshnessState freshness,
    String authoritativeSource,
    Instant resolvedAt,
    Instant lastIngestionAt,
    Duration threshold) {}
