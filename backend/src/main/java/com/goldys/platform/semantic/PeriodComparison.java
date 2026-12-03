package com.goldys.platform.semantic;

import java.math.BigDecimal;

public record PeriodComparison(long coversA, long coversB, BigDecimal coversDeltaPercent) {}
