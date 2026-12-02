package com.goldys.platform.canonical;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;

/**
 * One version of a supplier-invoice metadata fact. Fact fields are immutable; a correction closes
 * this row and inserts a successor sharing the same logical identity.
 *
 * <p>The identity is supplier-scoped: {@code sourceRecordRef} is {@code
 * "<supplierSourceRef>::<invoiceNumber>"} and {@code logicalEntityId} derives from it, so two
 * suppliers that issue the same invoice number are distinct invoices. {@code supplierLogicalId} is
 * the stable supplier identity (the supplier's own {@code logicalEntityId}); {@code supplierName}
 * and {@code supplierSourceRef} are denormalized snapshots kept for compatibility with existing
 * queries.
 */
@Entity
@Table(name = "canonical_invoice")
class CanonicalInvoice extends BitemporalEntity {
  @Column(name = "supplier_logical_id", updatable = false)
  private UUID supplierLogicalId;

  @Column(name = "supplier_source_ref", updatable = false)
  private String supplierSourceRef;

  @Column(name = "supplier_name", updatable = false)
  private String supplierName;

  @Column(name = "invoice_number", nullable = false, updatable = false)
  private String invoiceNumber;

  @Column(name = "invoice_date", nullable = false, updatable = false)
  private LocalDate invoiceDate;

  @Column(name = "due_date", updatable = false)
  private LocalDate dueDate;

  @Column(name = "total_amount", updatable = false, precision = 14, scale = 4)
  private BigDecimal totalAmount;

  @Column(name = "purchase_number", updatable = false)
  private String purchaseNumber;

  @Column(name = "pdf_filename", updatable = false)
  private String pdfFilename;

  @Column(name = "account_number", updatable = false)
  private String accountNumber;

  @Column(name = "tax_code", updatable = false)
  private String taxCode;

  @Column(name = "amount_ex_tax", updatable = false, precision = 14, scale = 4)
  private BigDecimal amountExTax;

  @Column(name = "gst_amount", updatable = false, precision = 14, scale = 4)
  private BigDecimal gstAmount;

  @Column(name = "freight_amount", updatable = false, precision = 14, scale = 4)
  private BigDecimal freightAmount;

  @Column(name = "freight_gst_amount", updatable = false, precision = 14, scale = 4)
  private BigDecimal freightGstAmount;

  protected CanonicalInvoice() {}

  private CanonicalInvoice(
      CanonicalInvoice previous, SupplierIdentity supplier, UUID rawRecordId, Instant recordedAt) {
    super(previous, rawRecordId, recordedAt);
    this.supplierLogicalId = supplier.logicalEntityId();
    this.supplierSourceRef = supplier.sourceRecordRef();
    this.supplierName = previous.supplierName;
    this.invoiceNumber = previous.invoiceNumber;
    this.invoiceDate = previous.invoiceDate;
    this.dueDate = previous.dueDate;
    this.totalAmount = previous.totalAmount;
    this.purchaseNumber = previous.purchaseNumber;
    this.pdfFilename = previous.pdfFilename;
    this.accountNumber = previous.accountNumber;
    this.taxCode = previous.taxCode;
    this.amountExTax = previous.amountExTax;
    this.gstAmount = previous.gstAmount;
    this.freightAmount = previous.freightAmount;
    this.freightGstAmount = previous.freightGstAmount;
  }

  CanonicalInvoice withSupplier(SupplierIdentity supplier, UUID rawRecordId, Instant recordedAt) {
    return new CanonicalInvoice(this, supplier, rawRecordId, recordedAt);
  }

  boolean conflictsWithSupplier(SupplierIdentity supplier) {
    return (supplierLogicalId != null && !supplierLogicalId.equals(supplier.logicalEntityId()))
        || (supplierSourceRef != null && !supplierSourceRef.equals(supplier.sourceRecordRef()));
  }

  private CanonicalInvoice(
      UUID logicalEntityId,
      String sourceSystem,
      String sourceRecordRef,
      UUID rawRecordId,
      Instant validFrom,
      Instant recordedAt,
      UUID supplierLogicalId,
      String supplierSourceRef,
      String supplierName,
      String invoiceNumber,
      LocalDate invoiceDate,
      LocalDate dueDate,
      BigDecimal totalAmount,
      String purchaseNumber,
      String pdfFilename,
      String accountNumber,
      String taxCode,
      BigDecimal amountExTax,
      BigDecimal gstAmount,
      BigDecimal freightAmount,
      BigDecimal freightGstAmount) {
    super(logicalEntityId, sourceSystem, sourceRecordRef, rawRecordId, validFrom, recordedAt);
    this.supplierLogicalId = supplierLogicalId;
    this.supplierSourceRef = supplierSourceRef;
    this.supplierName = supplierName;
    this.invoiceNumber = invoiceNumber;
    this.invoiceDate = invoiceDate;
    this.dueDate = dueDate;
    this.totalAmount = totalAmount;
    this.purchaseNumber = purchaseNumber;
    this.pdfFilename = pdfFilename;
    this.accountNumber = accountNumber;
    this.taxCode = taxCode;
    this.amountExTax = amountExTax;
    this.gstAmount = gstAmount;
    this.freightAmount = freightAmount;
    this.freightGstAmount = freightGstAmount;
  }

  static CanonicalInvoice create(
      UUID logicalEntityId,
      String sourceSystem,
      String sourceRecordRef,
      UUID rawRecordId,
      Instant validFrom,
      Instant recordedAt,
      UUID supplierLogicalId,
      String supplierSourceRef,
      String supplierName,
      String invoiceNumber,
      LocalDate invoiceDate,
      LocalDate dueDate,
      BigDecimal totalAmount,
      String purchaseNumber,
      String pdfFilename,
      String accountNumber,
      String taxCode,
      BigDecimal amountExTax,
      BigDecimal gstAmount,
      BigDecimal freightAmount,
      BigDecimal freightGstAmount) {
    return new CanonicalInvoice(
        logicalEntityId,
        sourceSystem,
        sourceRecordRef,
        rawRecordId,
        validFrom,
        recordedAt,
        supplierLogicalId,
        supplierSourceRef,
        supplierName,
        invoiceNumber,
        invoiceDate,
        dueDate,
        totalAmount,
        purchaseNumber,
        pdfFilename,
        accountNumber,
        taxCode,
        amountExTax,
        gstAmount,
        freightAmount,
        freightGstAmount);
  }

  boolean sameFact(InvoiceInput input) {
    return Objects.equals(supplierName, input.supplierName())
        && Objects.equals(invoiceNumber, input.invoiceNumber())
        && Objects.equals(invoiceDate, input.invoiceDate())
        && Objects.equals(dueDate, input.dueDate())
        && Objects.equals(purchaseNumber, input.purchaseNumber())
        && Objects.equals(pdfFilename, input.pdfFilename())
        && Objects.equals(accountNumber, input.accountNumber())
        && Objects.equals(taxCode, input.taxCode())
        && sameAmount(totalAmount, input.totalAmount())
        && sameAmount(amountExTax, input.amountExTax())
        && sameAmount(gstAmount, input.gstAmount())
        && sameAmount(freightAmount, input.freightAmount())
        && sameAmount(freightGstAmount, input.freightGstAmount());
  }

  private static boolean sameAmount(BigDecimal a, BigDecimal b) {
    if (a == null || b == null) {
      return a == b;
    }
    return a.compareTo(b) == 0;
  }

  UUID supplierLogicalId() {
    return supplierLogicalId;
  }

  String supplierSourceRef() {
    return supplierSourceRef;
  }

  String supplierName() {
    return supplierName;
  }

  String invoiceNumber() {
    return invoiceNumber;
  }

  LocalDate invoiceDate() {
    return invoiceDate;
  }

  LocalDate dueDate() {
    return dueDate;
  }

  BigDecimal totalAmount() {
    return totalAmount;
  }

  String purchaseNumber() {
    return purchaseNumber;
  }

  String pdfFilename() {
    return pdfFilename;
  }

  String accountNumber() {
    return accountNumber;
  }

  String taxCode() {
    return taxCode;
  }

  BigDecimal amountExTax() {
    return amountExTax;
  }

  BigDecimal gstAmount() {
    return gstAmount;
  }

  BigDecimal freightAmount() {
    return freightAmount;
  }

  BigDecimal freightGstAmount() {
    return freightGstAmount;
  }
}
