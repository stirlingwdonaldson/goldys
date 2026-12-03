package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record StocktakeInput(
    String sourceSystem,
    int stocktakeId,
    LocalDate stocktakeDate,
    String description,
    String outletName,
    BigDecimal totalStockValue,
    Boolean isPartial,
    Boolean isLocked,
    UUID rawRecordId) {}
