package com.goldys.platform.semantic;

import java.time.LocalDate;
import java.util.List;

public interface DeletedSaleMetricsQuery {

  List<DeletedSaleDay> dailyTotals(LocalDate from, LocalDate to);
}
