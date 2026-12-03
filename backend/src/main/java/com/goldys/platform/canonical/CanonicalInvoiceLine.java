package com.goldys.platform.canonical;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "canonical_invoice_line")
class CanonicalInvoiceLine extends BitemporalEntity {
  @Column(name = "invoice_number", nullable = false, updatable = false)
  private String invoiceNumber;

  @Column(name = "invoice_logical_id", updatable = false)
  private UUID invoiceLogicalId;

  @Column(name = "invoice_date", nullable = false, updatable = false)
  private LocalDate invoiceDate;

  @Column(name = "product_name_key", nullable = false, updatable = false, length = 512)
  private String productNameKey;

  @Column(name = "stock_code", updatable = false)
  private String stockCode;

  @Column(name = "quantity", updatable = false, precision = 14, scale = 4)
  private BigDecimal quantity;

  @Column(name = "unit_cost", updatable = false, precision = 14, scale = 4)
  private BigDecimal unitCost;

  @Column(name = "line_total", nullable = false, updatable = false, precision = 14, scale = 4)
  private BigDecimal lineTotal;

  @Column(name = "category", updatable = false)
  private String category;

  @Column(name = "uom", updatable = false, length = 32)
  private String uom;

  @Column(name = "unit_quantity", updatable = false, precision = 14, scale = 4)
  private BigDecimal unitQuantity;

  @Column(name = "pack_size", updatable = false, precision = 14, scale = 4)
  private BigDecimal packSize;

  @Column(name = "wet_amount", updatable = false, precision = 14, scale = 4)
  private BigDecimal wetAmount;

  @Column(name = "line_total_inc_tax", updatable = false, precision = 14, scale = 4)
  private BigDecimal lineTotalIncTax;

  @Column(name = "line_gst_amount", updatable = false, precision = 14, scale = 4)
  private BigDecimal lineGstAmount;

  @Column(name = "line_tax_rate", updatable = false, precision = 14, scale = 4)
  private BigDecimal lineTaxRate;

  @Column(name = "inc_gst", updatable = false)
  private Boolean incGst;

  @Column(name = "origin", updatable = false, length = 16)
  private String origin;

  protected CanonicalInvoiceLine() {}

  private CanonicalInvoiceLine(
      UUID logicalEntityId,
      String sourceSystem,
      String sourceRecordRef,
      UUID rawRecordId,
      Instant validFrom,
      Instant recordedAt,
      String invoiceNumber,
      UUID invoiceLogicalId,
      LocalDate invoiceDate,
      String productNameKey,
      String stockCode,
      BigDecimal quantity,
      BigDecimal unitCost,
      BigDecimal lineTotal,
      String category,
      String uom,
      BigDecimal unitQuantity,
      BigDecimal packSize,
      BigDecimal wetAmount,
      BigDecimal lineTotalIncTax,
      BigDecimal lineGstAmount,
      BigDecimal lineTaxRate,
      Boolean incGst,
      String origin) {
    super(logicalEntityId, sourceSystem, sourceRecordRef, rawRecordId, validFrom, recordedAt);
    this.invoiceNumber = invoiceNumber;
    this.invoiceLogicalId = invoiceLogicalId;
    this.invoiceDate = invoiceDate;
    this.productNameKey = productNameKey;
    this.stockCode = stockCode;
    this.quantity = quantity;
    this.unitCost = unitCost;
    this.lineTotal = lineTotal;
    this.category = category;
    this.uom = uom;
    this.unitQuantity = unitQuantity;
    this.packSize = packSize;
    this.wetAmount = wetAmount;
    this.lineTotalIncTax = lineTotalIncTax;
    this.lineGstAmount = lineGstAmount;
    this.lineTaxRate = lineTaxRate;
    this.incGst = incGst;
    this.origin = origin;
  }

  static CanonicalInvoiceLine create(
      UUID logicalEntityId,
      String sourceSystem,
      String sourceRecordRef,
      UUID rawRecordId,
      Instant validFrom,
      Instant recordedAt,
      String invoiceNumber,
      UUID invoiceLogicalId,
      LocalDate invoiceDate,
      String productNameKey,
      String stockCode,
      BigDecimal quantity,
      BigDecimal unitCost,
      BigDecimal lineTotal,
      String category,
      String uom,
      BigDecimal unitQuantity,
      BigDecimal packSize,
      BigDecimal wetAmount,
      BigDecimal lineTotalIncTax,
      BigDecimal lineGstAmount,
      BigDecimal lineTaxRate,
      Boolean incGst,
      String origin) {
    return new CanonicalInvoiceLine(
        logicalEntityId,
        sourceSystem,
        sourceRecordRef,
        rawRecordId,
        validFrom,
        recordedAt,
        invoiceNumber,
        invoiceLogicalId,
        invoiceDate,
        productNameKey,
        stockCode,
        quantity,
        unitCost,
        lineTotal,
        category,
        uom,
        unitQuantity,
        packSize,
        wetAmount,
        lineTotalIncTax,
        lineGstAmount,
        lineTaxRate,
        incGst,
        origin);
  }

  CanonicalInvoiceLine reparented(UUID invoiceLogicalId, Instant at) {
    return new CanonicalInvoiceLine(
        logicalEntityId(),
        sourceSystem(),
        sourceRecordRef(),
        rawRecordId(),
        validFrom(),
        at,
        invoiceNumber,
        invoiceLogicalId,
        invoiceDate,
        productNameKey,
        stockCode,
        quantity,
        unitCost,
        lineTotal,
        category,
        uom,
        unitQuantity,
        packSize,
        wetAmount,
        lineTotalIncTax,
        lineGstAmount,
        lineTaxRate,
        incGst,
        origin);
  }

  boolean sameCsvContent(InvoiceLineInput input) {
    return Objects.equals(productNameKey, input.productNameKey())
        && Objects.equals(stockCode, input.stockCode())
        && sameAmount(quantity, input.quantity())
        && sameAmount(unitCost, input.unitCost())
        && sameAmount(lineTotal, input.lineTotal());
  }

  CanonicalInvoiceLine rekeyed(InvoiceLineInput input, Instant at) {
    return new CanonicalInvoiceLine(
        logicalEntityId(),
        sourceSystem(),
        input.sourceRecordRef(),
        input.rawRecordId(),
        Objects.equals(invoiceDate, input.invoiceDate()) ? validFrom() : at,
        at,
        invoiceNumber,
        input.invoiceLogicalId(),
        input.invoiceDate(),
        input.productNameKey(),
        input.stockCode(),
        input.quantity(),
        input.unitCost(),
        input.lineTotal(),
        category,
        uom,
        unitQuantity,
        packSize,
        wetAmount,
        sameCsvContent(input) ? lineTotalIncTax : null,
        sameCsvContent(input) ? lineGstAmount : null,
        sameCsvContent(input) ? lineTaxRate : null,
        sameCsvContent(input) ? incGst : null,
        origin);
  }

  boolean sameFact(InvoiceLineInput input) {
    return Objects.equals(invoiceNumber, input.invoiceNumber())
        && Objects.equals(invoiceDate, input.invoiceDate())
        && Objects.equals(productNameKey, input.productNameKey())
        && Objects.equals(stockCode, input.stockCode())
        && sameAmount(quantity, input.quantity())
        && sameAmount(unitCost, input.unitCost())
        && sameAmount(lineTotal, input.lineTotal())
        && Objects.equals(category, input.category());
  }

  private static boolean sameAmount(BigDecimal a, BigDecimal b) {
    if (a == null || b == null) {
      return a == b;
    }
    return a.compareTo(b) == 0;
  }

  String invoiceNumber() {
    return invoiceNumber;
  }

  UUID invoiceLogicalId() {
    return invoiceLogicalId;
  }

  LocalDate invoiceDate() {
    return invoiceDate;
  }

  String productNameKey() {
    return productNameKey;
  }

  String stockCode() {
    return stockCode;
  }

  BigDecimal quantity() {
    return quantity;
  }

  BigDecimal unitCost() {
    return unitCost;
  }

  BigDecimal lineTotal() {
    return lineTotal;
  }

  String category() {
    return category;
  }

  String uom() {
    return uom;
  }

  BigDecimal unitQuantity() {
    return unitQuantity;
  }

  BigDecimal packSize() {
    return packSize;
  }

  BigDecimal wetAmount() {
    return wetAmount;
  }

  BigDecimal lineTotalIncTax() {
    return lineTotalIncTax;
  }

  BigDecimal lineGstAmount() {
    return lineGstAmount;
  }

  BigDecimal lineTaxRate() {
    return lineTaxRate;
  }

  Boolean incGst() {
    return incGst;
  }

  String origin() {
    return origin;
  }
}
