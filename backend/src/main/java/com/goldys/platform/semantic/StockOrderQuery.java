package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface StockOrderQuery {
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
