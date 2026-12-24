package com.goldys.platform.forecasting;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.math.BigDecimal;

@JsonIgnoreProperties(ignoreUnknown = true)
public record TrialForecast(BigDecimal median, BigDecimal p10, BigDecimal p90) {}
