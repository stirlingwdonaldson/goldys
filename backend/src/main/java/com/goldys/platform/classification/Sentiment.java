package com.goldys.platform.classification;

import java.math.BigDecimal;

public record Sentiment(String label, BigDecimal confidence) {}
