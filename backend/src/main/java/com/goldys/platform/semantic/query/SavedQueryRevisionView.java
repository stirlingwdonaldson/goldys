package com.goldys.platform.semantic.query;

import java.time.Instant;

public record SavedQueryRevisionView(int revision, String createdBy, Instant createdAt) {}
