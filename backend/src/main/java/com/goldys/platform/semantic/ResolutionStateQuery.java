package com.goldys.platform.semantic;

import com.goldys.platform.semantic.catalog.MetricId;
import java.time.LocalDate;
import java.util.List;

public interface ResolutionStateQuery {

  /** Persisted daily-sales value; null while missing or unresolved. */
  default java.math.BigDecimal resolvedSalesValue(MetricId metric, LocalDate date) {
    return null;
  }

  /** Resolution decisions for a metric between {@code from} and {@code to}, inclusive. */
  List<ResolutionState> states(MetricId metric, LocalDate from, LocalDate to);
}
