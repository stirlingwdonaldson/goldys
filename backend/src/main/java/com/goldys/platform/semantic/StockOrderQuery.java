package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** Current CTB stock-order headers. Header-only: the source exposes no order lines. */
public interface StockOrderQuery {
  /** Current stock-order headers with order date on or after {@code from}, newest first. */
  List<StockOrderHeader> ordersSince(LocalDate from);

  record StockOrderHeader(
      String sourceSystem,
      int stockOrderId,
      String stockOrderNo,
      LocalDate orderDate,
      Integer supplierId,
      String supplierName,
      String status,
      BigDecimal orderTotal,
      String invoiceReferenceNo,
      boolean creditNote,
      boolean template) {}
}
