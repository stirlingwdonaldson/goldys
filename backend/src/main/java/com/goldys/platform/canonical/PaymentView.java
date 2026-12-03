package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;

public record PaymentView(
    LocalDate tradingDate,
    String paymentTypeName,
    BigDecimal amount,
    BigDecimal tip,
    int paymentCount) {}
