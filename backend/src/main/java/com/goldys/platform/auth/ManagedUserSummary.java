package com.goldys.platform.auth;

import java.time.Instant;
import java.util.UUID;

public record ManagedUserSummary(
    UUID id, String email, String displayName, boolean active, Instant createdAt, boolean self) {}
