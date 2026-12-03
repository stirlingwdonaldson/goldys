package com.goldys.platform.application;

public record ForecastMetricDto(
    String metric, String name, String unit, String sourceDomain, String requiredPermission) {}
