package com.goldys.platform.semantic.catalog;

import java.math.BigDecimal;

public record MetricRankedItem(
    String label, BigDecimal primary, BigDecimal secondary, boolean hasConflict) {}
