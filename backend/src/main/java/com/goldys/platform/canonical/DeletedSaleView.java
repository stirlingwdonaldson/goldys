package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;

public record DeletedSaleView(LocalDate tradingDate, BigDecimal totalIncTax, BigDecimal totalTax) {}
