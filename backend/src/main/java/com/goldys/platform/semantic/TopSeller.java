package com.goldys.platform.semantic;

import java.math.BigDecimal;

public record TopSeller(
    String productName, BigDecimal quantitySold, BigDecimal amount, boolean hasConflict) {}
