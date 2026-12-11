package com.goldys.platform.canonical;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "canonical_payment")
class CanonicalPayment extends BitemporalEntity {
  @Column(name = "trading_date", nullable = false, updatable = false)
  private LocalDate tradingDate;

  @Column(name = "sale_number", nullable = false, updatable = false)
  private String saleNumber;

  @Column(name = "payment_type_code", updatable = false)
  private String paymentTypeCode;

  @Column(name = "payment_type_name", updatable = false)
  private String paymentTypeName;

  @Column(name = "payment_source_type", updatable = false)
  private String paymentSourceType;

  @Column(name = "lspay_payment_mode", updatable = false)
  private String lspayPaymentMode;

  @Column(name = "clearing_account", updatable = false)
  private String clearingAccount;

  @Column(name = "amount", nullable = false, updatable = false)
  private BigDecimal amount;

  @Column(name = "tip", nullable = false, updatable = false)
  private BigDecimal tip;

  @Column(name = "tendered", nullable = false, updatable = false)
  private BigDecimal tendered;

  @Column(name = "surcharge", nullable = false, updatable = false)
  private BigDecimal surcharge;

  @Column(name = "payment_count", nullable = false, updatable = false)
  private int paymentCount;

  @Column(name = "tip_count", nullable = false, updatable = false)
  private int tipCount;

  @Column(name = "reconciled", nullable = false, updatable = false)
  private String reconciled;

  @Column(name = "register_code", updatable = false)
  private String registerCode;

  @Column(name = "register_name", updatable = false)
  private String registerName;

  @Column(name = "staff_name", updatable = false)
  private String staffName;

  @Column(name = "staff_code", updatable = false)
  private String staffCode;

  @Column(name = "site_id", updatable = false)
  private String siteId;

  @Column(name = "customer_name", updatable = false)
  private String customerName;

  protected CanonicalPayment() {}

  private CanonicalPayment(
      UUID logicalEntityId,
      String sourceSystem,
      String sourceRecordRef,
      UUID rawRecordId,
      Instant validFrom,
      Instant recordedAt,
      LocalDate tradingDate,
      String saleNumber,
      String paymentTypeCode,
      String paymentTypeName,
      String paymentSourceType,
      String lspayPaymentMode,
      String clearingAccount,
      BigDecimal amount,
      BigDecimal tip,
      BigDecimal tendered,
      BigDecimal surcharge,
      int paymentCount,
      int tipCount,
      String reconciled,
      String registerCode,
      String registerName,
      String staffName,
      String staffCode,
      String siteId,
      String customerName) {
    super(logicalEntityId, sourceSystem, sourceRecordRef, rawRecordId, validFrom, recordedAt);
    this.tradingDate = tradingDate;
    this.saleNumber = saleNumber;
    this.paymentTypeCode = paymentTypeCode;
    this.paymentTypeName = paymentTypeName;
    this.paymentSourceType = paymentSourceType;
    this.lspayPaymentMode = lspayPaymentMode;
    this.clearingAccount = clearingAccount;
    this.amount = amount;
    this.tip = tip;
    this.tendered = tendered;
    this.surcharge = surcharge;
    this.paymentCount = paymentCount;
    this.tipCount = tipCount;
    this.reconciled = reconciled;
    this.registerCode = registerCode;
    this.registerName = registerName;
    this.staffName = staffName;
    this.staffCode = staffCode;
    this.siteId = siteId;
    this.customerName = customerName;
  }

  static CanonicalPayment create(
      UUID logicalEntityId,
      String sourceSystem,
      String sourceRecordRef,
      UUID rawRecordId,
      Instant validFrom,
      Instant recordedAt,
      PaymentInput input) {
    return new CanonicalPayment(
        logicalEntityId,
        sourceSystem,
        sourceRecordRef,
        rawRecordId,
        validFrom,
        recordedAt,
        input.tradingDate(),
        input.saleNumber(),
        input.paymentTypeCode(),
        input.paymentTypeName(),
        input.paymentSourceType(),
        input.lspayPaymentMode(),
        input.clearingAccount(),
        input.amount(),
        input.tip(),
        input.tendered(),
        input.surcharge(),
        input.paymentCount(),
        input.tipCount(),
        input.reconciled(),
        input.registerCode(),
        input.registerName(),
        input.staffName(),
        input.staffCode(),
        input.siteId(),
        input.customerName());
  }

  boolean sameFact(PaymentInput input) {
    return changedFields(input).isEmpty();
  }

  List<String> changedFields(PaymentInput input) {
    var changed = new ArrayList<String>();
    differs(changed, "trading_date", !Objects.equals(tradingDate, input.tradingDate()));
    differs(changed, "sale_number", !Objects.equals(saleNumber, input.saleNumber()));
    differs(
        changed, "payment_type_code", !Objects.equals(paymentTypeCode, input.paymentTypeCode()));
    differs(
        changed, "payment_type_name", !Objects.equals(paymentTypeName, input.paymentTypeName()));
    differs(
        changed,
        "payment_source_type",
        !Objects.equals(paymentSourceType, input.paymentSourceType()));
    differs(
        changed, "lspay_payment_mode", !Objects.equals(lspayPaymentMode, input.lspayPaymentMode()));
    differs(changed, "clearing_account", !Objects.equals(clearingAccount, input.clearingAccount()));
    differs(changed, "amount", !sameAmount(amount, input.amount()));
    differs(changed, "tip", !sameAmount(tip, input.tip()));
    differs(changed, "tendered", !sameAmount(tendered, input.tendered()));
    differs(changed, "surcharge", !sameAmount(surcharge, input.surcharge()));
    differs(changed, "payment_count", !Objects.equals(paymentCount, input.paymentCount()));
    differs(changed, "tip_count", !Objects.equals(tipCount, input.tipCount()));
    differs(changed, "reconciled", !Objects.equals(reconciled, input.reconciled()));
    differs(changed, "register_code", !Objects.equals(registerCode, input.registerCode()));
    differs(changed, "register_name", !Objects.equals(registerName, input.registerName()));
    differs(changed, "staff_name", !Objects.equals(staffName, input.staffName()));
    differs(changed, "staff_code", !Objects.equals(staffCode, input.staffCode()));
    differs(changed, "site_id", !Objects.equals(siteId, input.siteId()));
    differs(changed, "customer_name", !Objects.equals(customerName, input.customerName()));
    return changed;
  }

  private static void differs(List<String> changed, String field, boolean differs) {
    if (differs) changed.add(field);
  }

  private static boolean sameAmount(BigDecimal a, BigDecimal b) {
    if (a == null || b == null) {
      return a == b;
    }
    return a.compareTo(b) == 0;
  }

  LocalDate tradingDate() {
    return tradingDate;
  }

  String saleNumber() {
    return saleNumber;
  }

  String paymentTypeCode() {
    return paymentTypeCode;
  }

  String paymentTypeName() {
    return paymentTypeName;
  }

  String paymentSourceType() {
    return paymentSourceType;
  }

  String lspayPaymentMode() {
    return lspayPaymentMode;
  }

  String clearingAccount() {
    return clearingAccount;
  }

  BigDecimal amount() {
    return amount;
  }

  BigDecimal tip() {
    return tip;
  }

  BigDecimal tendered() {
    return tendered;
  }

  BigDecimal surcharge() {
    return surcharge;
  }

  int paymentCount() {
    return paymentCount;
  }

  int tipCount() {
    return tipCount;
  }

  String reconciled() {
    return reconciled;
  }

  String registerCode() {
    return registerCode;
  }

  String registerName() {
    return registerName;
  }

  String staffName() {
    return staffName;
  }

  String staffCode() {
    return staffCode;
  }

  String siteId() {
    return siteId;
  }

  String customerName() {
    return customerName;
  }
}
