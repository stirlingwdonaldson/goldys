package com.goldys.platform.semantic;

import java.time.LocalDate;

public record SentimentBucket(LocalDate periodStart, long positive, long neutral, long negative) {}
