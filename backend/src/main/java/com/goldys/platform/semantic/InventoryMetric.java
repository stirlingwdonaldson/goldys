package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;

public record InventoryMetric(
    LocalDate date,
    BigDecimal purchases,
    BigDecimal wastage,
    BigDecimal stockOnHand,
    String authoritativeSource,
    boolean hasConflict) {}
