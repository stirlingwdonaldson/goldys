package com.goldys.platform.connectors.lightspeed;

import java.math.BigDecimal;
import java.time.LocalDate;

public record LightspeedAllSale(LocalDate saleDate, BigDecimal totalIncTax, BigDecimal totalTax) {}
