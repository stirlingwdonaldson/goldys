package com.goldys.platform.connectors.lightspeed;

import java.math.BigDecimal;
import java.time.LocalDate;

public record LightspeedProductSale(
    LocalDate tradingDate, String productName, BigDecimal quantitySold, BigDecimal amount) {}
