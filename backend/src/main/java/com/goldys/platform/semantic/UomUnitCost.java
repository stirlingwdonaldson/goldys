package com.goldys.platform.semantic;

import java.math.BigDecimal;

public record UomUnitCost(
    String uom, BigDecimal lineTotal, BigDecimal quantity, BigDecimal unitCost) {}
