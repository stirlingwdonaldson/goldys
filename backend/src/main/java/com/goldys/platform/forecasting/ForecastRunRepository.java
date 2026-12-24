package com.goldys.platform.forecasting;

import java.time.LocalDate;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ForecastRunRepository extends JpaRepository<ForecastRun, UUID> {
  List<ForecastRun> findTop30ByOrderByCreatedAtDesc();

  List<ForecastRun> findByStatus(ForecastRunStatus status);

  List<ForecastRun> findByTargetMetricAndHistoryToAndStatusIn(
      String targetMetric, LocalDate historyTo, Collection<ForecastRunStatus> statuses);

  @Query(
      """
      select r.historyTo as historyTo, r.modelVersion as modelVersion, r.series as series
      from ForecastRun r
      where r.status = com.goldys.platform.forecasting.ForecastRunStatus.SUCCEEDED
        and r.targetMetric = :target and r.historyTo >= :from
      order by r.historyTo, r.createdAt
      """)
  List<OutcomeRow> outcomeRows(String target, LocalDate from);

  default List<ForecastOutcome> latestOutcomes(String target, LocalDate from) {
    Map<LocalDate, ForecastOutcome> latest = new LinkedHashMap<>();
    for (OutcomeRow row : outcomeRows(target, from))
      latest.put(
          row.getHistoryTo(),
          new ForecastOutcome(row.getHistoryTo(), row.getModelVersion(), row.getSeries()));
    return List.copyOf(latest.values());
  }

  interface OutcomeRow {
    LocalDate getHistoryTo();

    String getModelVersion();

    List<ForecastDay> getSeries();
  }
}
