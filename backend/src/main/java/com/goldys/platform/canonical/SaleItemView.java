package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;

public record SaleItemView(
    LocalDate tradingDate, String categoryName, BigDecimal quantitySold, BigDecimal amount) {}
