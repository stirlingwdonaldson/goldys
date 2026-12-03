package com.goldys.platform.application;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ForecastSeriesPointDto(
    LocalDate date,
    BigDecimal median,
    BigDecimal p10,
    BigDecimal p90,
    BigDecimal food,
    BigDecimal bev,
    BigDecimal baseline,
    BigDecimal bookedCovers,
    Boolean publicHoliday,
    String publicHolidayName,
    Boolean publicHolidayEve,
    Boolean dayAfterPublicHoliday,
    Boolean schoolHoliday,
    Boolean uniInSession,
    BigDecimal serviceTempMaxC,
    BigDecimal serviceRainMm,
    String weatherSource,
    BigDecimal observedBookedCovers) {}
