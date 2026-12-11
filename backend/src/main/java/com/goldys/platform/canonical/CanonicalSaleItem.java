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
@Table(name = "canonical_sale_item")
class CanonicalSaleItem extends BitemporalEntity {
  @Column(name = "trading_date", nullable = false, updatable = false)
  private LocalDate tradingDate;

  @Column(name = "sale_number", updatable = false)
  private String saleNumber;

  @Column(name = "site_number", updatable = false)
  private Long siteNumber;

  @Column(name = "item_name", updatable = false, length = 255)
  private String itemName;

  @Column(name = "product_number", updatable = false)
  private String productNumber;

  @Column(name = "sku", updatable = false)
  private String sku;

  @Column(name = "category_name", updatable = false)
  private String categoryName;

  @Column(name = "quantity_sold", updatable = false, precision = 20, scale = 6)
  private BigDecimal quantitySold;

  @Column(name = "amount", updatable = false, precision = 38, scale = 2)
  private BigDecimal amount;

  @Column(name = "sold_price_inc_tax", updatable = false)
  private BigDecimal soldPriceIncTax;

  @Column(name = "total_tax", updatable = false)
  private BigDecimal totalTax;

  @Column(name = "cost_inc_tax", updatable = false)
  private BigDecimal costIncTax;

  @Column(name = "order_type", updatable = false)
  private String orderType;

  @Column(name = "sale_type", updatable = false)
  private String saleType;

  @Column(name = "staff_name", updatable = false)
  private String staffName;

  @Column(name = "register_name", updatable = false)
  private String registerName;

  @Column(name = "table_number", updatable = false)
  private String tableNumber;

  @Column(name = "sale_closed_ten_minute_time", updatable = false)
  private java.time.LocalTime saleClosedTenMinuteTime;

  java.time.LocalTime saleClosedTenMinuteTime() {
    return saleClosedTenMinuteTime;
  }

  @Column(name = "sale_closed_time", updatable = false)
  private java.time.LocalTime saleClosedTime;

  @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.JSON)
  @Column(name = "adjustment", columnDefinition = "jsonb", updatable = false)
  private com.goldys.platform.semantic.SaleAdjustment adjustment;

  com.goldys.platform.semantic.SaleAdjustment adjustment() {
    return adjustment;
  }

  protected CanonicalSaleItem() {}

  CanonicalSaleItem(CanonicalSaleItem previous, BigDecimal quantity, UUID rawId, Instant at) {
    super(previous, rawId, at);
    tradingDate = previous.tradingDate;
    saleNumber = previous.saleNumber;
    siteNumber = previous.siteNumber;
    itemName = previous.itemName;
    productNumber = previous.productNumber;
    sku = previous.sku;
    categoryName = previous.categoryName;
    quantitySold = quantity;
    amount = previous.amount;
    soldPriceIncTax = previous.soldPriceIncTax;
    totalTax = previous.totalTax;
    costIncTax = previous.costIncTax;
    orderType = previous.orderType;
    saleType = previous.saleType;
    staffName = previous.staffName;
    registerName = previous.registerName;
    tableNumber = previous.tableNumber;
    saleClosedTime = previous.saleClosedTime;
    saleClosedTenMinuteTime = previous.saleClosedTenMinuteTime;
    adjustment = previous.adjustment;
  }

  CanonicalSaleItem(
      CanonicalSaleItem previous,
      BigDecimal quantity,
      BigDecimal amount,
      BigDecimal tax,
      UUID rawId,
      Instant at) {
    this(previous, quantity, rawId, at);
    this.amount = amount;
    this.totalTax = tax;
  }

  static CanonicalSaleItem dividedMeasures(
      CanonicalSaleItem previous, int divisor, UUID rawId, Instant at) {
    var successor =
        new CanonicalSaleItem(
            previous,
            divide(previous.quantitySold, divisor),
            divide(previous.amount, divisor),
            divide(previous.totalTax, divisor),
            rawId,
            at);
    successor.costIncTax = divide(previous.costIncTax, divisor);
    var adjusted = previous.adjustment;
    if (adjusted != null)
      successor.adjustment =
          new com.goldys.platform.semantic.SaleAdjustment(
              divide(adjusted.finalExTax(), divisor),
              divide(adjusted.grossIncTax(), divisor),
              divide(adjusted.grossExTax(), divisor),
              divide(adjusted.amountIncTax(), divisor),
              divide(adjusted.amountExTax(), divisor),
              adjusted.type(),
              adjusted.reason(),
              adjusted.level(),
              adjusted.promotion());
    return successor;
  }

  private static BigDecimal divide(BigDecimal value, int divisor) {
    return value == null ? null : value.divide(BigDecimal.valueOf(divisor));
  }

  static boolean dividesExactly(SaleItemInput fact, int divisor) {
    try {
      for (BigDecimal value :
          java.util.Arrays.asList(
              fact.quantitySold(), fact.amount(), fact.totalTax(), fact.costIncTax()))
        divide(value, divisor);
      if (fact.adjustment() != null)
        for (BigDecimal value :
            java.util.Arrays.asList(
                fact.adjustment().finalExTax(),
                fact.adjustment().grossIncTax(),
                fact.adjustment().grossExTax(),
                fact.adjustment().amountIncTax(),
                fact.adjustment().amountExTax())) divide(value, divisor);
      return true;
    } catch (ArithmeticException inexact) {
      return false;
    }
  }

  SaleItemInput repairInput() {
    return new SaleItemInput(
        sourceSystem(),
        sourceRecordRef(),
        tradingDate,
        saleNumber,
        itemName,
        productNumber,
        sku,
        categoryName,
        quantitySold,
        amount,
        soldPriceIncTax,
        totalTax,
        costIncTax,
        orderType,
        saleType,
        staffName,
        registerName,
        tableNumber,
        rawRecordId(),
        adjustment,
        siteNumber,
        saleClosedTenMinuteTime);
  }

  java.time.LocalTime saleClosedTime() {
    return saleClosedTime;
  }

  private CanonicalSaleItem(
      UUID logicalEntityId,
      String sourceSystem,
      String sourceRecordRef,
      UUID rawRecordId,
      Instant validFrom,
      Instant recordedAt,
      SaleItemInput input) {
    super(logicalEntityId, sourceSystem, sourceRecordRef, rawRecordId, validFrom, recordedAt);
    this.saleClosedTenMinuteTime = input.saleClosedTenMinuteTime();
    this.tradingDate = input.tradingDate();
    this.saleNumber = input.saleNumber();
    this.siteNumber = input.siteNumber();
    this.itemName = input.itemName();
    this.productNumber = input.productNumber();
    this.sku = input.sku();
    this.categoryName = input.categoryName();
    this.quantitySold = input.quantitySold();
    this.amount = input.amount();
    this.soldPriceIncTax = input.soldPriceIncTax();
    this.totalTax = input.totalTax();
    this.costIncTax = input.costIncTax();
    this.orderType = input.orderType();
    this.saleType = input.saleType();
    this.staffName = input.staffName();
    this.registerName = input.registerName();
    this.tableNumber = input.tableNumber();
    this.adjustment = input.adjustment();
  }

  static CanonicalSaleItem create(
      UUID logicalEntityId,
      String sourceSystem,
      String sourceRecordRef,
      UUID rawRecordId,
      Instant validFrom,
      Instant recordedAt,
      SaleItemInput input) {
    return new CanonicalSaleItem(
        logicalEntityId, sourceSystem, sourceRecordRef, rawRecordId, validFrom, recordedAt, input);
  }

  boolean sameFact(SaleItemInput input) {
    return Objects.equals(saleClosedTenMinuteTime, input.saleClosedTenMinuteTime())
        && Objects.equals(siteNumber, input.siteNumber())
        && Objects.equals(tradingDate, input.tradingDate())
        && Objects.equals(saleNumber, input.saleNumber())
        && Objects.equals(itemName, input.itemName())
        && Objects.equals(productNumber, input.productNumber())
        && Objects.equals(sku, input.sku())
        && Objects.equals(categoryName, input.categoryName())
        && sameAmount(quantitySold, input.quantitySold())
        && sameAmount(amount, input.amount())
        && sameAmount(soldPriceIncTax, input.soldPriceIncTax())
        && sameAmount(totalTax, input.totalTax())
        && sameAmount(costIncTax, input.costIncTax())
        && Objects.equals(orderType, input.orderType())
        && Objects.equals(saleType, input.saleType())
        && Objects.equals(staffName, input.staffName())
        && Objects.equals(registerName, input.registerName())
        && Objects.equals(tableNumber, input.tableNumber())
        && Objects.equals(adjustment, input.adjustment());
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

  Long siteNumber() {
    return siteNumber;
  }

  String saleNumber() {
    return saleNumber;
  }

  String itemName() {
    return itemName;
  }

  String productNumber() {
    return productNumber;
  }

  String sku() {
    return sku;
  }

  String categoryName() {
    return categoryName;
  }

  BigDecimal quantitySold() {
    return quantitySold;
  }

  BigDecimal amount() {
    return amount;
  }

  BigDecimal soldPriceIncTax() {
    return soldPriceIncTax;
  }

  BigDecimal totalTax() {
    return totalTax;
  }

  BigDecimal costIncTax() {
    return costIncTax;
  }

  String orderType() {
    return orderType;
  }

  String saleType() {
    return saleType;
  }

  String staffName() {
    return staffName;
  }

  String registerName() {
    return registerName;
  }

  String tableNumber() {
    return tableNumber;
  }
}
