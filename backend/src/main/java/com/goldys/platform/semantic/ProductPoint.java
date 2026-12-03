package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.util.UUID;

public record ProductPoint(
    String productNameKey, double x, double y, UUID categoryId, BigDecimal confidence) {}
