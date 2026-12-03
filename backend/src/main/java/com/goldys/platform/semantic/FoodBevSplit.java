package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;

public record FoodBevSplit(LocalDate date, BigDecimal food, BigDecimal bev) {}
