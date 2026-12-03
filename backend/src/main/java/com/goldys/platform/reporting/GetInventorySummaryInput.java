package com.goldys.platform.reporting;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;

public record GetInventorySummaryInput(LocalDate startDate, LocalDate endDate)
    implements ToolInput {
  public GetInventorySummaryInput {
    Objects.requireNonNull(startDate, "startDate");
    Objects.requireNonNull(endDate, "endDate");
    if (endDate.isBefore(startDate)) {
      throw new IllegalArgumentException("endDate is before startDate");
    }
  }

  public Map<String, Object> toMap() {
    Map<String, Object> map = new LinkedHashMap<>();
    map.put("startDate", startDate.toString());
    map.put("endDate", endDate.toString());
    return map;
  }
}
