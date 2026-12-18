package com.goldys.platform.forecasting;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ForecastRunRepository extends JpaRepository<ForecastRun, UUID> {
  List<ForecastRun> findAllByOrderByCreatedAtDesc();

  List<ForecastRun> findByStatus(ForecastRunStatus status);

  List<ForecastRun> findByStatusAndTargetMetricAndHistoryToGreaterThanEqual(
      ForecastRunStatus status, String targetMetric, java.time.LocalDate historyFrom);
}
