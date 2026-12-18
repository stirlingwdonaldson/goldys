package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface PlatformFigureQuery {
  int MAX_DAYS = 92;

  List<PlatformFigureComparison> compare(LocalDate from, LocalDate to);

  List<InvoiceLineMismatch> invoiceLineMismatches(LocalDate from, LocalDate to);

  record InvoiceLineMismatch(
      LocalDate invoiceDate,
      String supplierName,
      String invoiceNumber,
      BigDecimal amountExTax,
      BigDecimal lineTotal,
      BigDecimal difference) {}
}
