package com.goldys.platform.forecasting;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "forecasting.timesfm")
public record TimesFmProperties(boolean enabled, String baseUrl) {}
