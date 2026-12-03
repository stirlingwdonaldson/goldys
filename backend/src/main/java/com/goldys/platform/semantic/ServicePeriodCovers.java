package com.goldys.platform.semantic;

import java.time.LocalDate;

public record ServicePeriodCovers(LocalDate date, String servicePeriod, long covers) {}
