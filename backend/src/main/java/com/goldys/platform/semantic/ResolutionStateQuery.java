package com.goldys.platform.semantic;

import com.goldys.platform.semantic.catalog.MetricId;
import java.time.LocalDate;
import java.util.List;

public interface ResolutionStateQuery {

  List<ResolutionState> states(MetricId metric, LocalDate from, LocalDate to);
}
