package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;

public record InvoiceLineView(
    String sourceSystem,
    String invoiceNumber,
    LocalDate invoiceDate,
    String productNameKey,
    BigDecimal lineTotal) {}
