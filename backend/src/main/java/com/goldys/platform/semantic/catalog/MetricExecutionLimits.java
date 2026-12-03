package com.goldys.platform.semantic.catalog;

import java.util.List;

public final class MetricExecutionLimits {
  public static final int MAX_DAYS = 3661;
  public static final int MAX_INPUT_ROWS = 100000;
  public static final int MAX_POINTS = 20000;
  public static final int MAX_CALENDAR_WORK = 100000;
  public static final int MAX_PLAN_POINTS = 40000;
  public static final int MAX_BATCH_QUERIES = 6;

  private MetricExecutionLimits() {}

  public static long days(TimeRange range) {
    return range.to().toEpochDay() - range.from().toEpochDay() + 1;
  }

  public static void validateRange(TimeRange range) {
    if (range.from().getYear() < 1 || range.to().getYear() > 9999 || days(range) > MAX_DAYS) {
      throw new IllegalArgumentException(
          "Metric range must use years 0001–9999 and at most " + MAX_DAYS + " inclusive days");
    }
  }

  public static void validateBatch(List<MetricQuery> queries) {
    if (queries.isEmpty() || queries.size() > MAX_BATCH_QUERIES) {
      throw new IllegalArgumentException("Metric plan must contain 1..6 queries");
    }
    validateWork(queries);
  }

  public static void validateWork(List<MetricQuery> queries) {
    long work = 0;
    long points = 0;
    for (MetricQuery query : queries) {
      validateRange(query.range());
      work += days(query.range()) * 4;
      points += query.dimensions().contains(Dimension.PRODUCT) ? MAX_POINTS : days(query.range());
    }
    if (work > MAX_CALENDAR_WORK || points > MAX_PLAN_POINTS) {
      throw new IllegalArgumentException("Metric plan exceeds calendar work limit");
    }
  }

  public static <T> List<T> boundedRows(List<T> rows) {
    if (rows.size() > MAX_INPUT_ROWS) {
      throw new IllegalArgumentException(
          "Metric dimension input exceeds row limit; shorten the range");
    }
    return rows;
  }

  public static void validateProductOutput(MetricQuery query, long groups) {
    long work = days(query.range()) * Math.max(1, groups);
    long points = query.grain() == TimeGrain.TOTAL ? Math.max(1, groups) : work;
    if (work > MAX_CALENDAR_WORK || points > MAX_POINTS) {
      throw new IllegalArgumentException(
          "Metric product output exceeds point/work limits; shorten the range or remove PRODUCT");
    }
  }
}
