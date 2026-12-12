package com.goldys.platform.canonical;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "canonical_stock_order")
class CanonicalStockOrder extends BitemporalEntity {
  @Column(name = "stock_order_id", nullable = false, updatable = false)
  private int stockOrderId;

  @Column(name = "stock_order_no", updatable = false, length = 255)
  private String stockOrderNo;

  @Column(name = "order_date", nullable = false, updatable = false)
  private LocalDate orderDate;

  @Column(name = "supplier_id", updatable = false)
  private Integer supplierId;

  @Column(name = "supplier_name", updatable = false, length = 512)
  private String supplierName;

  @Column(name = "status", updatable = false, length = 64)
  private String status;

  @Column(name = "order_total", updatable = false, precision = 14, scale = 4)
  private BigDecimal orderTotal;

  @Column(name = "invoice_reference_no", updatable = false, length = 255)
  private String invoiceReferenceNo;

  @Column(name = "proforma_invoice_id", updatable = false)
  private Integer proformaInvoiceId;

  @Column(name = "is_credit_note", updatable = false)
  private Boolean creditNote;

  @Column(name = "is_template", updatable = false)
  private Boolean template;

  protected CanonicalStockOrder() {}

  private CanonicalStockOrder(
      UUID logicalEntityId,
      String sourceRecordRef,
      Instant validFrom,
      Instant recordedAt,
      StockOrderInput input) {
    super(
        logicalEntityId,
        input.sourceSystem(),
        sourceRecordRef,
        input.rawRecordId(),
        validFrom,
        recordedAt);
    this.stockOrderId = input.stockOrderId();
    this.stockOrderNo = input.stockOrderNo();
    this.orderDate = input.orderDate();
    this.supplierId = input.supplierId();
    this.supplierName = input.supplierName();
    this.status = input.status();
    this.orderTotal = input.orderTotal();
    this.invoiceReferenceNo = input.invoiceReferenceNo();
    this.proformaInvoiceId = input.proformaInvoiceId();
    this.creditNote = input.creditNote();
    this.template = input.template();
  }

  static CanonicalStockOrder create(
      UUID logicalEntityId,
      String sourceRecordRef,
      Instant validFrom,
      Instant recordedAt,
      StockOrderInput input) {
    return new CanonicalStockOrder(logicalEntityId, sourceRecordRef, validFrom, recordedAt, input);
  }

  boolean sameFact(StockOrderInput input) {
    return stockOrderId == input.stockOrderId()
        && Objects.equals(stockOrderNo, input.stockOrderNo())
        && Objects.equals(orderDate, input.orderDate())
        && Objects.equals(supplierId, input.supplierId())
        && Objects.equals(supplierName, input.supplierName())
        && Objects.equals(status, input.status())
        && sameAmount(orderTotal, input.orderTotal())
        && Objects.equals(invoiceReferenceNo, input.invoiceReferenceNo())
        && Objects.equals(proformaInvoiceId, input.proformaInvoiceId())
        && Objects.equals(creditNote, input.creditNote())
        && Objects.equals(template, input.template());
  }

  private static boolean sameAmount(BigDecimal a, BigDecimal b) {
    if (a == null || b == null) return a == b;
    return a.setScale(4, RoundingMode.HALF_UP).compareTo(b.setScale(4, RoundingMode.HALF_UP)) == 0;
  }

  int stockOrderId() {
    return stockOrderId;
  }

  String status() {
    return status;
  }

  BigDecimal orderTotal() {
    return orderTotal;
  }
}
