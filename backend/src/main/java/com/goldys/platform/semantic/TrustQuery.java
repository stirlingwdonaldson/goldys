package com.goldys.platform.semantic;

import com.goldys.platform.semantic.catalog.MetricId;
import com.goldys.platform.semantic.catalog.TimeRange;
import java.time.LocalDate;

public interface TrustQuery {

  TrustSummary trustFor(MetricId metric, TimeRange range);

  Provenance provenanceFor(MetricId metric, LocalDate date);
}
