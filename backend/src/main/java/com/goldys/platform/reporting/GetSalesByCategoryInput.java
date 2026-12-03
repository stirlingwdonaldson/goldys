package com.goldys.platform.reporting;

import java.time.LocalDate;

public record GetSalesByCategoryInput(LocalDate startDate, LocalDate endDate)
    implements ToolInput {}
