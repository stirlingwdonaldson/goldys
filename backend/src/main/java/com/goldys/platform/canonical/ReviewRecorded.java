package com.goldys.platform.canonical;

import java.util.List;

public record ReviewRecorded(
    String reviewId,
    String source,
    Integer overallRating,
    String comment,
    String privateNote,
    List<String> tags) {}
