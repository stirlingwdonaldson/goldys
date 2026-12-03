package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;

public record PaymentMix(
    LocalDate tradingDate,
    String paymentTypeName,
    BigDecimal amount,
    BigDecimal tip,
    long count,
    boolean hasConflict) {}
