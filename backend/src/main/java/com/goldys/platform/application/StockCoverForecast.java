package com.goldys.platform.application;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** Top-item usage forecast compared with expected stock on hand. Quantities are stock packs. */
public record StockCoverForecast(
    LocalDate asOf,
    int horizonDays,
    int maxHorizonDays,
    String modelVersion,
    LocalDate rankingFrom,
    LocalDate rankingTo,
    Integer stocktakeId,
    LocalDate stocktakeDate,
    List<Item> items,
    List<String> notices) {

  public enum Status {
    OK,
    SHORTFALL,
    SHORTFALL_OPEN_ORDER,
    NO_COUNT,
    NO_FORECAST
  }

  public record Item(
      int rank,
      String stockCode,
      String description,
      String supplierName,
      BigDecimal packSize,
      String packUnit,
      BigDecimal volumeUsed,
      String volumeUnit,
      List<SaleItem> saleItems,
      BigDecimal countedPacks,
      BigDecimal receivedSinceCountPacks,
      BigDecimal usedSinceCountPacks,
      BigDecimal onHandTodayPacks,
      List<Day> days,
      LocalDate firstShortfallDate,
      Status status,
      List<OpenOrder> openOrders) {}

  public record SaleItem(String name, BigDecimal serves) {}

  public record Day(
      LocalDate date,
      BigDecimal forecastPacks,
      BigDecimal lowPacks,
      BigDecimal highPacks,
      BigDecimal deliveriesPacks,
      BigDecimal expectedOnHandPacks,
      boolean shortfall) {}

  public record OpenOrder(String orderNo, LocalDate orderDate, String status, BigDecimal total) {}
}
