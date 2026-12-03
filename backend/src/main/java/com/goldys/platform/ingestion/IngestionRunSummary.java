package com.goldys.platform.ingestion;

import java.time.Instant;

public record IngestionRunSummary(
    String sourceSystem,
    String connectorName,
    String status,
    Instant startedAt,
    String failureSummary,
    FailureDetail failure) {}
