package com.goldys.platform.ingestion;

public record IngestionHealth(Integer completenessPercent, String timeToDetectFailure) {}
