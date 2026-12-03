package com.goldys.platform.classification;

import java.math.BigDecimal;
import java.util.List;

public record ReviewClassification(
    Sentiment sentiment, BigDecimal predictedRating, List<AspectSentiment> aspects) {}
