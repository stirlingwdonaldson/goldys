package com.goldys.platform.application;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record ForecastRunDto(
    UUID id,
    String status,
    String targetMetric,
    List<String> covariates,
    LocalDate historyFrom,
    LocalDate historyTo,
    int horizonDays,
    Instant createdAt,
    List<ForecastSeriesPointDto> series,
    String errorMessage,
    String modelVersion,
    ForecastDiagnosticsDto diagnostics,
    List<String> notices,
    List<String> dataGaps,
    List<String> modelNotes) {}
