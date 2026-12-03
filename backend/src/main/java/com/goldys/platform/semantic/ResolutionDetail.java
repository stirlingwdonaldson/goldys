package com.goldys.platform.semantic;

import java.time.Instant;

public record ResolutionDetail(
    String kind, String source, String reason, String actor, Instant at) {}
