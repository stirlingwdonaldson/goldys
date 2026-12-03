package com.goldys.platform.semantic;

import java.time.LocalDate;
import java.util.List;

public interface InvoiceLineMetricsQuery {

  List<UomUnitCost> unitCostByUom(LocalDate from, LocalDate to);

  List<SupplierCogs> cogsBySupplier(LocalDate from, LocalDate to);
}
