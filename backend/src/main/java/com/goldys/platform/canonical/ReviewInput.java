package com.goldys.platform.canonical;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ReviewInput(
    String sourceSystem,
    String reviewId,
    String source,
    Instant reviewedAt,
    Instant visitedAt,
    Integer overallRating,
    Integer foodRating,
    Integer serviceRating,
    Integer ambienceRating,
    Integer valueRating,
    String noiseLabel,
    Boolean wouldRecommend,
    String comment,
    String privateNote,
    List<String> tags,
    List<String> keywords,
    String guestId,
    String guestName,
    UUID rawRecordId) {}
