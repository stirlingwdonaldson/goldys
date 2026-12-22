package com.goldys.platform.connectors.ctb;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record CtInvoice(
    String supplierCode,
    String supplierName,
    String purchaseNumber,
    LocalDate invoiceDate,
    String invoiceNumber,
    LocalDate dueDate,
    BigDecimal amountExTax,
    BigDecimal gstAmount,
    BigDecimal freightAmount,
    BigDecimal incTaxAmount,
    List<String> pdfFilenames,
    List<CtInvoiceLine> lines,
    BigDecimal freightAmountExTax,
    String invoiceTaxFlag,
    String documentType,
    String outletCode,
    String outletName,
    String supplierGlCode) {}
