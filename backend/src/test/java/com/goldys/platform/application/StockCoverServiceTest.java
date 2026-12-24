package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.goldys.platform.application.StockCoverForecast.Status;
import com.goldys.platform.auth.AccessDeniedException;
import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.forecasting.ForecastDay;
import com.goldys.platform.forecasting.ForecastModelException;
import com.goldys.platform.forecasting.ForecastOutcome;
import com.goldys.platform.forecasting.ForecastRunRepository;
import com.goldys.platform.forecasting.SeriesForecastClient;
import com.goldys.platform.forecasting.TimesFmProperties;
import com.goldys.platform.semantic.StockCoverQuery;
import com.goldys.platform.semantic.StockCoverQuery.CountSnapshot;
import com.goldys.platform.semantic.StockCoverQuery.CountedLine;
import com.goldys.platform.semantic.StockCoverQuery.Receipt;
import com.goldys.platform.semantic.StockCoverQuery.StockItemUsage;
import com.goldys.platform.semantic.StockCoverQuery.StockUsage;
import com.goldys.platform.semantic.StockOrderQuery;
import com.goldys.platform.semantic.StockOrderQuery.StockOrderHeader;
import com.goldys.platform.semantic.catalog.Calendar;
import com.goldys.platform.semantic.catalog.MetricId;
import com.goldys.platform.semantic.catalog.MetricPoint;
import com.goldys.platform.semantic.catalog.MetricProvenance;
import com.goldys.platform.semantic.catalog.MetricQueryService;
import com.goldys.platform.semantic.catalog.MetricSeries;
import com.goldys.platform.semantic.catalog.TimeGrain;
import com.goldys.platform.semantic.catalog.TimeRange;
import com.goldys.platform.semantic.catalog.TimeSeriesResult;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class StockCoverServiceTest {
  static final LocalDate AS_OF = LocalDate.of(2026, 12, 12);
  static final ZoneId ZONE = ZoneId.of("Australia/Melbourne");

  final StockCoverQuery query = mock(StockCoverQuery.class);
  final StockOrderQuery orders = mock(StockOrderQuery.class);
  final SeriesForecastClient model = mock(SeriesForecastClient.class);
  final MetricQueryService metrics = mock(MetricQueryService.class);
  final ForecastRunRepository salesForecasts = mock(ForecastRunRepository.class);
  final PermissionService permissions = mock(PermissionService.class);
  final UserRole role = new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  final Clock clock = Clock.fixed(AS_OF.atTime(10, 0).atZone(ZONE).toInstant(), ZONE);
  StockCoverService service =
      new StockCoverService(
          query,
          orders,
          model,
          metrics,
          salesForecasts,
          new TimesFmProperties(true, "http://x"),
          permissions,
          clock);

  @BeforeEach
  void evidence() {
    StockItemUsage keg =
        usage("87882", "Carlton Draught Keg", "CUB", "50", "l", "351.70", "50", "l", "2");
    StockItemUsage vodka =
        usage("V700", "House Vodka 700ml", "Paramount", "700", "ml", "24.53", "0.7", "l", "0.5");
    StockItemUsage neverBought = usage("BP_1", "Water", null, "1", "l", null, "1", "l", "100");
    StockItemUsage eggs = usage("EGG", "Eggs", "Farm", "1", "each", "0.50", null, null, "30");
    Set<LocalDate> trading = new java.util.TreeSet<>(keg.packsByDate().keySet());
    when(metrics.query(any()))
        .thenReturn(
            new TimeSeriesResult(
                MetricId.SALES_NET,
                List.of(
                    new MetricSeries(
                        null,
                        List.of(new MetricPoint(AS_OF.minusDays(1), new BigDecimal("9000"))))),
                List.of(),
                new MetricProvenance(
                    MetricId.SALES_NET,
                    "1",
                    new TimeRange(AS_OF.minusDays(182), AS_OF.minusDays(1), Calendar.CALENDAR),
                    TimeGrain.DAY,
                    "resolved_daily_sales",
                    clock.instant(),
                    List.of(),
                    "1")));
    when(query.usage(any(), any()))
        .thenReturn(
            new StockUsage(
                trading,
                List.of(vodka, keg, neverBought, eggs),
                Map.of(AS_OF.minusDays(1), new BigDecimal("100")),
                Map.of(AS_OF.minusDays(1), new BigDecimal("90"))));
    LocalDate counted = AS_OF.minusDays(4);
    when(query.latestCompleteCount(AS_OF))
        .thenReturn(
            Optional.of(
                new CountSnapshot(
                    47,
                    counted,
                    Map.of(
                        "87882",
                        List.of(
                            new CountedLine(new BigDecimal("6.632"), new BigDecimal("351.70")),
                            new CountedLine(new BigDecimal("40"), new BigDecimal("7.03")))))));
    when(query.receipts(any(), any()))
        .thenReturn(
            List.of(
                new Receipt("87882", counted.minusDays(1), new BigDecimal("22"), null),
                new Receipt(
                    "87882", counted.plusDays(1), new BigDecimal("10"), new BigDecimal("351.70")),
                new Receipt(
                    "87882", AS_OF.plusDays(3), new BigDecimal("20"), new BigDecimal("351.70")),
                new Receipt(
                    "V700", AS_OF.minusDays(9), new BigDecimal("24"), new BigDecimal("24.53")),
                new Receipt(
                    "EGG", AS_OF.minusDays(9), new BigDecimal("180"), new BigDecimal("0.50"))));
    when(orders.ordersSince(AS_OF.minusDays(21)))
        .thenReturn(
            List.of(
                order("CUB", "WAIT_FOR_PDF_INV", false),
                order("CUB", "INVOICE_SENT", false),
                order("CUB", "NONE", true)));
    when(model.forecast(any()))
        .thenAnswer(
            call -> {
              SeriesForecastClient.Request request = call.getArgument(0);
              List<SeriesForecastClient.Forecast> out = new ArrayList<>();
              for (var s : request.series()) {
                List<LocalDate> dates =
                    AS_OF.datesUntil(AS_OF.plusDays(request.horizon())).toList();
                List<BigDecimal> mid = dates.stream().map(d -> new BigDecimal("3")).toList();
                out.add(
                    new SeriesForecastClient.Forecast(
                        s.key(), dates, Map.of("0.1", mid, "0.5", mid, "0.9", mid), null));
              }
              return new SeriesForecastClient.Response("sales-share-1", out);
            });
  }

  @Test
  void ranksPurchasedVolumeStockAndFlagsTheFirstShortfallDay() {
    var result = service.topItems(role, null);

    assertThat(result.horizonDays()).isEqualTo(14);
    assertThat(result.maxHorizonDays()).isEqualTo(14);
    assertThat(result.stocktakeId()).isEqualTo(47);
    assertThat(result.items())
        .extracting(StockCoverForecast.Item::stockCode)
        .containsExactly("87882", "V700");
    var keg = result.items().getFirst();
    assertThat(keg.volumeUsed()).isEqualByComparingTo("5600");
    assertThat(keg.countedPacks()).isEqualByComparingTo("6.632");
    assertThat(keg.receivedSinceCountPacks()).isEqualByComparingTo("10");
    assertThat(keg.usedSinceCountPacks()).isEqualByComparingTo("8");
    assertThat(keg.onHandTodayPacks()).isEqualByComparingTo("8.632");
    assertThat(keg.days()).hasSize(14);
    assertThat(keg.days().get(1).shortfall()).isFalse();
    assertThat(keg.days().get(2).expectedOnHandPacks()).isEqualByComparingTo("2.632");
    assertThat(keg.days().get(2).shortfall()).isTrue();
    assertThat(keg.days().get(3).deliveriesPacks()).isEqualByComparingTo("20");
    assertThat(keg.days().get(3).shortfall()).isFalse();
    assertThat(keg.firstShortfallDate()).isEqualTo(AS_OF.plusDays(2));
    assertThat(keg.openOrders()).singleElement().extracting("status").isEqualTo("WAIT_FOR_PDF_INV");
    assertThat(keg.status()).isEqualTo(Status.SHORTFALL_OPEN_ORDER);
    assertThat(keg.saleItems()).extracting(StockCoverForecast.SaleItem::name).contains("Pint");

    var vodka = result.items().get(1);
    assertThat(vodka.status()).isEqualTo(Status.NO_COUNT);
    assertThat(vodka.countedPacks()).isNull();
    assertThat(vodka.onHandTodayPacks()).isNull();
    assertThat(vodka.days().getFirst().expectedOnHandPacks()).isNull();
    assertThat(vodka.days().getFirst().forecastPacks()).isEqualByComparingTo("3");

    assertThat(result.notices())
        .anyMatch(n -> n.contains("14 days (2 weeks)"))
        .anyMatch(n -> n.startsWith("1 stocktake or invoice lines"))
        .anyMatch(n -> n.startsWith("90% of items sold"));
  }

  @Test
  void measuredLossFromTwoStocktakesScalesUsageAndTheForecastHistory() {
    LocalDate closing = AS_OF.minusDays(4);
    LocalDate opening = closing.minusDays(56);
    when(query.earliestCompleteCount(AS_OF.minusDays(182), closing.minusDays(28)))
        .thenReturn(
            Optional.of(
                new CountSnapshot(
                    40,
                    opening,
                    Map.of(
                        "87882",
                        List.of(new CountedLine(BigDecimal.TEN, new BigDecimal("351.70")))))));
    when(query.receipts(any(), any()))
        .thenReturn(
            List.of(
                new Receipt(
                    "87882",
                    opening.plusDays(3),
                    new BigDecimal("114.232"),
                    new BigDecimal("351.70")),
                new Receipt(
                    "87882", AS_OF.plusDays(3), new BigDecimal("20"), new BigDecimal("351.70")),
                new Receipt(
                    "V700", AS_OF.minusDays(9), new BigDecimal("24"), new BigDecimal("24.53"))));

    var result = service.topItems(role, null);

    var keg = result.items().getFirst();
    assertThat(keg.loss().source()).isEqualTo(StockCoverForecast.LossSource.MEASURED);
    assertThat(keg.loss().countedUsePacks()).isEqualByComparingTo("117.6");
    assertThat(keg.loss().pouredPacks()).isEqualByComparingTo("112");
    assertThat(keg.loss().lossPercent()).isEqualByComparingTo("4.8");
    assertThat(keg.loss().lossPerPack()).isEqualByComparingTo("2.381");
    assertThat(keg.loss().lossUnit()).isEqualTo("l");
    assertThat(keg.loss().measuredFrom()).isEqualTo(opening);
    assertThat(keg.loss().measuredTo()).isEqualTo(closing);
    assertThat(keg.usedSinceCountPacks()).isEqualByComparingTo("8.4");
    assertThat(keg.onHandTodayPacks()).isEqualByComparingTo("-1.768");

    var request = org.mockito.ArgumentCaptor.forClass(SeriesForecastClient.Request.class);
    verify(model).forecast(request.capture());
    var kegSeries =
        request.getValue().series().stream().filter(x -> x.key().equals("87882")).findFirst();
    assertThat(kegSeries.orElseThrow().values().getLast()).isEqualByComparingTo("2.1");

    var vodka = result.items().get(1);
    assertThat(vodka.loss().source()).isEqualTo(StockCoverForecast.LossSource.RECIPE);
    assertThat(vodka.loss().note()).contains("Not counted under this stock code");
  }

  @Test
  void theLatestSalesForecastDrivesItemUseForTheDaysAhead() {
    when(salesForecasts.latestOutcomes("sales.net", AS_OF.minusDays(4)))
        .thenReturn(
            List.of(outcome(AS_OF.minusDays(2), "11000"), outcome(AS_OF.minusDays(1), "12000")));

    var result = service.topItems(role, null);

    var request = org.mockito.ArgumentCaptor.forClass(SeriesForecastClient.Request.class);
    verify(model).forecast(request.capture());
    var sent = request.getValue();
    assertThat(sent.net()).hasSameSizeAs(sent.dates());
    assertThat(sent.net().getLast()).isEqualByComparingTo("9000");
    assertThat(sent.net().getFirst()).isNull();
    assertThat(sent.salesForecast()).hasSize(14);
    assertThat(sent.salesForecast().getFirst().date()).isEqualTo(AS_OF);
    assertThat(sent.salesForecast())
        .allSatisfy(d -> assertThat(d.median()).isEqualByComparingTo("12000"));
    assertThat(result.notices()).noneMatch(n -> n.startsWith("No current sales forecast"));
  }

  @Test
  void saysWhenThereIsNoCurrentSalesForecastToWorkFrom() {
    assertThat(service.topItems(role, null).notices())
        .anyMatch(n -> n.startsWith("No current sales forecast"));
  }

  private static ForecastOutcome outcome(LocalDate historyTo, String median) {
    List<ForecastDay> days =
        historyTo
            .plusDays(1)
            .datesUntil(historyTo.plusDays(91))
            .map(d -> new ForecastDay(d, Map.of("0.5", new BigDecimal(median))))
            .toList();
    return new ForecastOutcome(historyTo, "timesfm-3.0-r2", days);
  }

  @Test
  void implausibleMeasuredLossFallsBackToTheRecipeAllowance() {
    LocalDate closing = AS_OF.minusDays(4);
    when(query.earliestCompleteCount(any(), any()))
        .thenReturn(
            Optional.of(
                new CountSnapshot(
                    40,
                    closing.minusDays(56),
                    Map.of("87882", List.of(new CountedLine(new BigDecimal("200"), null))))));

    var keg = service.topItems(role, null).items().getFirst();

    assertThat(keg.loss().source()).isEqualTo(StockCoverForecast.LossSource.RECIPE);
    assertThat(keg.loss().note()).contains("not plausible");
    assertThat(keg.loss().lossPercent()).isEqualByComparingTo("0");
    assertThat(keg.usedSinceCountPacks()).isEqualByComparingTo("8");
  }

  @Test
  void withoutAnEarlierStocktakeTheRecipeAllowanceIsUsedAndExplained() {
    var keg = service.topItems(role, null).items().getFirst();

    assertThat(keg.loss().source()).isEqualTo(StockCoverForecast.LossSource.RECIPE);
    assertThat(keg.loss().note()).contains("two complete stocktakes");
    assertThat(keg.loss().measuredFrom()).isNull();
  }

  @Test
  void horizonBeyondTwoWeeksIsRejectedBeforeReadingData() {
    assertThatThrownBy(() -> service.topItems(role, 15))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("14 days");
    assertThatThrownBy(() -> service.topItems(role, 0))
        .isInstanceOf(IllegalArgumentException.class);
    verify(query, never()).usage(any(), any());
  }

  @Test
  void shorterHorizonOnlyForecastsThoseDays() {
    var keg = service.topItems(role, 2).items().getFirst();

    assertThat(keg.days()).hasSize(2);
    assertThat(keg.status()).isEqualTo(Status.OK);
  }

  @Test
  void modelOutageKeepsStockEvidenceButMarksNoForecast() {
    doThrow(new ForecastModelException("down")).when(model).forecast(any());

    var result = service.topItems(role, 14);

    var keg = result.items().getFirst();
    assertThat(result.modelVersion()).isNull();
    assertThat(keg.status()).isEqualTo(Status.NO_FORECAST);
    assertThat(keg.onHandTodayPacks()).isEqualByComparingTo("8.632");
    assertThat(keg.days().getFirst().expectedOnHandPacks()).isEqualByComparingTo("8.632");
    assertThat(keg.days().get(1).expectedOnHandPacks()).isNull();
    assertThat(keg.days()).noneMatch(StockCoverForecast.Day::shortfall);
    assertThat(result.notices()).anyMatch(n -> n.contains("forecasting service is unavailable"));
  }

  @Test
  void deniedStockAccessReadsNothing() {
    doThrow(new AccessDeniedException("denied"))
        .when(permissions)
        .require(role, new ResourceKey("inventory.stock"), PermissionAction.READ);

    assertThatThrownBy(() -> service.topItems(role, 14)).isInstanceOf(AccessDeniedException.class);
    verify(query, never()).usage(any(), any());
  }

  @Test
  void packPricingToleratesMissingCostsButRejectsOtherUnits() {
    assertThat(StockCoverService.packPriced(null, new BigDecimal("10"))).isTrue();
    assertThat(StockCoverService.packPriced(new BigDecimal("12"), new BigDecimal("10"))).isTrue();
    assertThat(StockCoverService.packPriced(new BigDecimal("60"), new BigDecimal("10"))).isFalse();
    assertThat(StockCoverService.packPriced(new BigDecimal("1"), new BigDecimal("10"))).isFalse();
  }

  private static StockItemUsage usage(
      String code,
      String description,
      String supplier,
      String packSize,
      String packUnit,
      String costPerPack,
      String volumePerPack,
      String volumeUnit,
      String packsPerDay) {
    Map<LocalDate, BigDecimal> packs = new TreeMap<>();
    Map<LocalDate, Map<String, BigDecimal>> serves = new TreeMap<>();
    for (LocalDate d = AS_OF.minusDays(182); d.isBefore(AS_OF); d = d.plusDays(1)) {
      packs.put(d, new BigDecimal(packsPerDay));
      serves.put(d, Map.of("Pint", BigDecimal.TEN, "Pot", BigDecimal.ONE));
    }
    return new StockItemUsage(
        code,
        description,
        supplier,
        new BigDecimal(packSize),
        packUnit,
        costPerPack == null ? null : new BigDecimal(costPerPack),
        volumePerPack == null ? null : new BigDecimal(volumePerPack),
        volumeUnit,
        packs,
        packs,
        serves);
  }

  private static StockOrderHeader order(String supplier, String status, boolean creditNote) {
    return new StockOrderHeader(
        "CTB",
        1,
        "SO-" + status,
        AS_OF.minusDays(3),
        9,
        supplier,
        status,
        new BigDecimal("6963.66"),
        null,
        creditNote,
        false);
  }
}
