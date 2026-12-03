package com.goldys.platform.semantic;

import java.time.Instant;

public record ConnectorHealth(String source, String connector, Instant lastRunAt, String status) {}
