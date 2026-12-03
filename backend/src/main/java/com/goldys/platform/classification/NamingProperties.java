package com.goldys.platform.classification;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "classification.naming")
public record NamingProperties(boolean enabled) {}
