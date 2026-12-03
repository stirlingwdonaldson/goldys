package com.goldys.platform.classification;

import java.math.BigDecimal;

public record AspectSentiment(String aspect, String label, BigDecimal confidence) {}
