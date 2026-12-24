package com.goldys.platform.forecasting;

import java.time.LocalDate;
import java.util.List;

public record ForecastOutcome(LocalDate historyTo, String modelVersion, List<ForecastDay> series) {}
