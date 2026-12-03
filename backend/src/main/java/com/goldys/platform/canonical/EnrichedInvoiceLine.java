package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;

public record EnrichedInvoiceLine(
    String invoiceNumber,
    LocalDate invoiceDate,
    String productNameKey,
    String stockCode,
    BigDecimal quantity,
    BigDecimal unitCost,
    BigDecimal lineTotal,
    String uom,
    BigDecimal unitQuantity,
    BigDecimal packSize,
    BigDecimal wetAmount,
    BigDecimal lineTotalIncTax,
    BigDecimal lineGstAmount,
    BigDecimal lineTaxRate,
    Boolean incGst,
    java.util.UUID invoiceId,
    String category) {

  public EnrichedInvoiceLine(
      String invoiceNumber,
      LocalDate invoiceDate,
      String productNameKey,
      String stockCode,
      BigDecimal quantity,
      BigDecimal unitCost,
      BigDecimal lineTotal,
      String uom,
      BigDecimal unitQuantity,
      BigDecimal packSize,
      BigDecimal wetAmount,
      BigDecimal lineTotalIncTax,
      BigDecimal lineGstAmount,
      BigDecimal lineTaxRate,
      Boolean incGst,
      java.util.UUID invoiceId) {
    this(
        invoiceNumber,
        invoiceDate,
        productNameKey,
        stockCode,
        quantity,
        unitCost,
        lineTotal,
        uom,
        unitQuantity,
        packSize,
        wetAmount,
        lineTotalIncTax,
        lineGstAmount,
        lineTaxRate,
        incGst,
        invoiceId,
        null);
  }

  public EnrichedInvoiceLine(
      String invoiceNumber,
      LocalDate invoiceDate,
      String productNameKey,
      String stockCode,
      BigDecimal quantity,
      BigDecimal unitCost,
      BigDecimal lineTotal,
      String uom,
      BigDecimal unitQuantity,
      BigDecimal packSize,
      BigDecimal wetAmount,
      BigDecimal lineTotalIncTax,
      BigDecimal lineGstAmount,
      BigDecimal lineTaxRate,
      Boolean incGst) {
    this(
        invoiceNumber,
        invoiceDate,
        productNameKey,
        stockCode,
        quantity,
        unitCost,
        lineTotal,
        uom,
        unitQuantity,
        packSize,
        wetAmount,
        lineTotalIncTax,
        lineGstAmount,
        lineTaxRate,
        incGst,
        null);
  }

  public EnrichedInvoiceLine(
      String invoiceNumber,
      LocalDate invoiceDate,
      String productNameKey,
      String stockCode,
      BigDecimal quantity,
      BigDecimal unitCost,
      BigDecimal lineTotal,
      String uom,
      BigDecimal unitQuantity,
      BigDecimal packSize,
      BigDecimal wetAmount) {
    this(
        invoiceNumber,
        invoiceDate,
        productNameKey,
        stockCode,
        quantity,
        unitCost,
        lineTotal,
        uom,
        unitQuantity,
        packSize,
        wetAmount,
        null,
        null,
        null,
        null);
  }
}
