package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record WastageInput(
    String sourceSystem,
    int wastageRecordId,
    int lineId,
    LocalDate wastageDate,
    String productNameKey,
    BigDecimal quantity,
    BigDecimal cost,
    String reason,
    String supplierName,
    String unitOfMeasurementName,
    String unitSize,
    Integer recipeId,
    UUID rawRecordId) {}
