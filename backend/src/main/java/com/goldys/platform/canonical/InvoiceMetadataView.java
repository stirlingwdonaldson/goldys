package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;

public record InvoiceMetadataView(
    String supplierName,
    String invoiceNumber,
    LocalDate invoiceDate,
    LocalDate dueDate,
    BigDecimal totalAmount,
    String purchaseNumber,
    String pdfFilename,
    BigDecimal amountExTax,
    BigDecimal gstAmount,
    BigDecimal freightAmount,
    java.util.UUID invoiceId,
    java.util.UUID supplierId) {
  public InvoiceMetadataView(
      String supplierName,
      String invoiceNumber,
      LocalDate invoiceDate,
      LocalDate dueDate,
      BigDecimal totalAmount,
      String purchaseNumber,
      String pdfFilename,
      BigDecimal amountExTax,
      BigDecimal gstAmount,
      BigDecimal freightAmount) {
    this(
        supplierName,
        invoiceNumber,
        invoiceDate,
        dueDate,
        totalAmount,
        purchaseNumber,
        pdfFilename,
        amountExTax,
        gstAmount,
        freightAmount,
        null,
        null);
  }
}
