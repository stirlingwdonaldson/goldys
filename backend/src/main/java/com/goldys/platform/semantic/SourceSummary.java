package com.goldys.platform.semantic;

public record SourceSummary(
    String source, long total, double averageRating, long positive, long negative) {}
