package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record StockCountInput(
    String sourceSystem,
    int stocktakeId,
    int lineId,
    LocalDate countedDate,
    String productNameKey,
    BigDecimal quantityOnHand,
    Integer stockId,
    String stockCode,
    String unitOfMeasurementName,
    BigDecimal unitCost,
    BigDecimal lineValue,
    String supplierName,
    String areaName,
    Integer recipeId,
    UUID rawRecordId) {}
