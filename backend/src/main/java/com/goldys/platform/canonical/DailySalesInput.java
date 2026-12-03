package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record DailySalesInput(
    String sourceSystem,
    LocalDate tradingDate,
    BigDecimal totalSales,
    BigDecimal gstTotal,
    BigDecimal netTotal,
    UUID rawRecordId) {}
