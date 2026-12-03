package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;

public record SaleItemMix(
    LocalDate tradingDate,
    String categoryName,
    BigDecimal quantity,
    BigDecimal amount,
    boolean hasConflict) {}
