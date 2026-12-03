package com.goldys.platform.semantic.query;

import java.time.Instant;
import java.util.UUID;

public record SavedQuerySummary(
    UUID id, String title, int revision, Instant createdAt, Instant updatedAt) {}
