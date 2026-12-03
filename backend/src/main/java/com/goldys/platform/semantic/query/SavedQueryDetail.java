package com.goldys.platform.semantic.query;

import java.time.Instant;
import java.util.UUID;

public record SavedQueryDetail(
    UUID id, String title, int revision, QueryPlan plan, Instant createdAt, Instant updatedAt) {}
