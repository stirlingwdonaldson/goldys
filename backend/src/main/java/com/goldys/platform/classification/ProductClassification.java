package com.goldys.platform.classification;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;

public record ProductClassification(
    UUID categoryId,
    Map<UUID, BigDecimal> probabilities,
    BigDecimal confidence,
    String responseModel) {
  public ProductClassification(
      UUID categoryId, Map<UUID, BigDecimal> probabilities, BigDecimal confidence) {
    this(categoryId, probabilities, confidence, "unknown");
  }
}
