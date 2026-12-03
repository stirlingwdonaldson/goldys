package com.goldys.platform.semantic;

import java.time.LocalDate;

public record ReviewFilter(
    LocalDate from,
    LocalDate to,
    String source,
    String sentiment,
    String aspect,
    Integer minRating,
    String query) {}
