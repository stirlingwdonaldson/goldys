package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record InvoiceInput(
    String sourceSystem,
    String invoiceNumber,
    String supplierName,
    String supplierCode,
    LocalDate invoiceDate,
    LocalDate dueDate,
    BigDecimal totalAmount,
    String purchaseNumber,
    String accountNumber,
    String taxCode,
    BigDecimal amountExTax,
    BigDecimal gstAmount,
    BigDecimal freightAmount,
    BigDecimal freightGstAmount,
    String pdfFilename,
    UUID rawRecordId) {}
