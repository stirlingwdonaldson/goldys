package com.goldys.platform.application;

import java.time.LocalDate;
import java.util.List;

public record CreateForecastRequest(
    String target, List<String> covariates, LocalDate historyFrom, int horizonDays) {}
