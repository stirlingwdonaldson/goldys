package com.goldys.platform.forecasting;

import com.goldys.platform.semantic.catalog.MetricPoint;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class ForecastSeriesAssembler {

  private ForecastSeriesAssembler() {}

  public static List<LocalDate> axis(LocalDate from, LocalDate to) {
    List<LocalDate> dates = new ArrayList<>();
    for (LocalDate date = from; !date.isAfter(to); date = date.plusDays(1)) {
      dates.add(date);
    }
    return dates;
  }

  public static List<BigDecimal> align(List<LocalDate> axis, List<MetricPoint> points) {
    Map<LocalDate, BigDecimal> byDate = new LinkedHashMap<>();
    for (MetricPoint point : points) {
      byDate.putIfAbsent(point.bucketStart(), point.value());
    }
    List<BigDecimal> aligned = new ArrayList<>(axis.size());
    for (LocalDate date : axis) {
      aligned.add(byDate.get(date));
    }
    return aligned;
  }

  public static ForecastModelRequest request(
      List<LocalDate> axis,
      List<MetricPoint> net,
      List<MetricPoint> bookedCovers,
      List<MetricPoint> bookings,
      List<MetricPoint> food,
      List<MetricPoint> bev,
      int horizon,
      List<String> quantiles) {
    return request(axis, net, bookedCovers, bookings, food, bev, horizon, quantiles, null);
  }

  public static ForecastModelRequest request(
      List<LocalDate> axis,
      List<MetricPoint> net,
      List<MetricPoint> bookedCovers,
      List<MetricPoint> bookings,
      List<MetricPoint> food,
      List<MetricPoint> bev,
      int horizon,
      List<String> quantiles,
      List<List<BigDecimal>> pickupCurve) {
    return new ForecastModelRequest(
        axis,
        align(axis, net),
        align(axis, bookedCovers),
        align(axis, bookings),
        align(axis, food),
        align(axis, bev),
        horizon,
        quantiles,
        pickupCurve);
  }
}
