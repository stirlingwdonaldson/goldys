package com.goldys.platform.application;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ForecastComparisonPointDto(
    LocalDate date, BigDecimal predictedMedian, BigDecimal actual, BigDecimal trialMedian) {}
