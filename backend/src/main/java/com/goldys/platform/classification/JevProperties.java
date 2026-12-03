package com.goldys.platform.classification;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "classification.jev")
public record JevProperties(boolean enabled, String baseUrl, String apiKey) {}
