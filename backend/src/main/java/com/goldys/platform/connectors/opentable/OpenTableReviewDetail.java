package com.goldys.platform.connectors.opentable;

import java.time.Instant;
import java.util.List;

public record OpenTableReviewDetail(
    String reviewId,
    String source,
    Instant reviewDate,
    Instant visitDate,
    String guestName,
    String guestId,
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
    List<String> keywords) {}
