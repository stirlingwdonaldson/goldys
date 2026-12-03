package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;

public record RatingTrendBucket(
    LocalDate periodStart, BigDecimal avgRating, BigDecimal recommendPercent) {}
