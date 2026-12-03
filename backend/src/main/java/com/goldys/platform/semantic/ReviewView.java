package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record ReviewView(
    String reviewId,
    String source,
    Instant reviewedAt,
    Integer overallRating,
    Integer foodRating,
    Integer serviceRating,
    Integer ambienceRating,
    Integer valueRating,
    String sentiment,
    double sentimentConfidence,
    BigDecimal predictedRating,
    String comment,
    String guestName,
    List<AspectSentimentView> aspects) {}
