package com.goldys.platform.forecasting;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;

public record ForecastDay(
    LocalDate date,
    Map<String, BigDecimal> quantiles,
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
    BigDecimal observedBookedCovers,
    BigDecimal modelMedian) {

  public ForecastDay(
      LocalDate date,
      Map<String, BigDecimal> quantiles,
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
      BigDecimal observedBookedCovers) {
    this(
        date,
        quantiles,
        food,
        bev,
        baseline,
        bookedCovers,
        publicHoliday,
        publicHolidayName,
        publicHolidayEve,
        dayAfterPublicHoliday,
        schoolHoliday,
        uniInSession,
        serviceTempMaxC,
        serviceRainMm,
        weatherSource,
        observedBookedCovers,
        null);
  }

  public ForecastDay(
      LocalDate date,
      Map<String, BigDecimal> quantiles,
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
      String weatherSource) {
    this(
        date,
        quantiles,
        food,
        bev,
        baseline,
        bookedCovers,
        publicHoliday,
        publicHolidayName,
        publicHolidayEve,
        dayAfterPublicHoliday,
        schoolHoliday,
        uniInSession,
        serviceTempMaxC,
        serviceRainMm,
        weatherSource,
        null,
        null);
  }

  public ForecastDay {
    Objects.requireNonNull(date, "date");
    quantiles =
        quantiles == null ? Map.of() : Collections.unmodifiableMap(new LinkedHashMap<>(quantiles));
  }

  public ForecastDay(LocalDate date, Map<String, BigDecimal> quantiles) {
    this(
        date, quantiles, null, null, null, null, null, null, null, null, null, null, null, null,
        null);
  }
}
