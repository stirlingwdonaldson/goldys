package com.goldys.platform.classification;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "classification.embedding")
public record EmbeddingProperties(boolean enabled, String baseUrl) {}
