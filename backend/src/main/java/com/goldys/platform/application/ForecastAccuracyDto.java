package com.goldys.platform.application;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record ForecastAccuracyDto(LocalDate from, LocalDate to, List<Band> bands) {

  public record Band(int fromDay, int toDay, int days, Score live, Score trial) {}

  public record Score(BigDecimal averageMiss, int within1000, int within2000) {}
}
