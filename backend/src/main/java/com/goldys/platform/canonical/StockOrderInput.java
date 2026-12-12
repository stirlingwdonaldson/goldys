package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/** One observed CTB stock-order header. CTB exposes no order lines. */
public record StockOrderInput(
    String sourceSystem,
    int stockOrderId,
    String stockOrderNo,
    LocalDate orderDate,
    Integer supplierId,
    String supplierName,
    String status,
    BigDecimal orderTotal,
    String invoiceReferenceNo,
    Integer proformaInvoiceId,
    Boolean creditNote,
    Boolean template,
    UUID rawRecordId) {}
