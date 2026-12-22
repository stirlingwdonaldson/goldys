package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;

public record LabourSalesDay(
    LocalDate date,
    BigDecimal wages,
    BigDecimal fohWages,
    BigDecimal bohWages,
    BigDecimal netSales,
    int unapprovedShifts) {}
