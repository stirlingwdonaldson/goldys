package com.goldys.platform.application;

import com.goldys.platform.semantic.catalog.TimeSeriesResult;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** A live, authorized snapshot; the same response supplies the screen and CSV. */
public record ActualObservationReport(
    String definitionId,
    String definitionVersion,
    String status,
    LocalDate from,
    LocalDate to,
    Instant generatedAt,
    String timezone,
    List<String> notices,
    List<Row> rows) {
  public ActualObservationReport {
    notices = List.copyOf(notices);
    rows = List.copyOf(rows);
  }

  public record Row(String label, String unit, TimeSeriesResult daily, TimeSeriesResult total) {}
}
