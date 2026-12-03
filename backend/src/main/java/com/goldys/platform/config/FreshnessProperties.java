package com.goldys.platform.config;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.freshness")
public record FreshnessProperties(
    Map<String, Duration> thresholds, Map<String, List<String>> sources) {

  public FreshnessProperties {
    thresholds = thresholds == null ? Map.of() : Map.copyOf(thresholds);
    sources =
        sources == null
            ? Map.of()
            : sources.entrySet().stream()
                .collect(
                    Collectors.toUnmodifiableMap(
                        Map.Entry::getKey, e -> List.copyOf(e.getValue())));
  }
}
