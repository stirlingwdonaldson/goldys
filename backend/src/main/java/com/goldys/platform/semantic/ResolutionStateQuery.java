package com.goldys.platform.semantic;

import com.goldys.platform.semantic.catalog.MetricId;
import java.time.LocalDate;
import java.util.List;

public interface ResolutionStateQuery {

  default java.math.BigDecimal resolvedSalesValue(MetricId metric, LocalDate date) {
    return null;
  }

  List<ResolutionState> states(MetricId metric, LocalDate from, LocalDate to);
}
