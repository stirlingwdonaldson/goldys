package com.goldys.platform.ingestion;

public record IngestionActivityPoint(String date, int clean, int failed) {}
