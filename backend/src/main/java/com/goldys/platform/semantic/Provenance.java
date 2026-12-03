package com.goldys.platform.semantic;

import com.goldys.platform.semantic.catalog.MetricId;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record Provenance(
    MetricId metric,
    LocalDate date,
    BigDecimal resolvedValue,
    TrustSummary trust,
    List<SourceValue> sources,
    ResolutionDetail resolution,
    List<UUID> rawRecordIds) {}
