package com.goldys.platform.semantic;

import java.math.BigDecimal;

public record CategorySales(
    String group, String category, BigDecimal quantity, BigDecimal amount) {}
