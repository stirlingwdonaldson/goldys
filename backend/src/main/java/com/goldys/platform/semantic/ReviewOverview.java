package com.goldys.platform.semantic;

public record ReviewOverview(
    long total,
    double averageRating,
    long positive,
    long neutral,
    long negative,
    double wouldRecommendPct) {}
