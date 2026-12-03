package com.goldys.platform.application;

import java.util.List;
import java.util.UUID;

public record ForecastComparisonDto(
    UUID runId, Double mape, Double mae, List<ForecastComparisonPointDto> points) {}
