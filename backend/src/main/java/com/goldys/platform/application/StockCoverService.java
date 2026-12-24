package com.goldys.platform.application;

import com.goldys.platform.application.StockCoverForecast.Day;
import com.goldys.platform.application.StockCoverForecast.Item;
import com.goldys.platform.application.StockCoverForecast.Loss;
import com.goldys.platform.application.StockCoverForecast.LossSource;
import com.goldys.platform.application.StockCoverForecast.OpenOrder;
import com.goldys.platform.application.StockCoverForecast.SaleItem;
import com.goldys.platform.application.StockCoverForecast.Status;
import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.forecasting.ForecastModelException;
import com.goldys.platform.forecasting.ForecastOutcome;
import com.goldys.platform.forecasting.ForecastRunRepository;
import com.goldys.platform.forecasting.ForecastSeriesAssembler;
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
import com.goldys.platform.semantic.catalog.MetricQuery;
import com.goldys.platform.semantic.catalog.MetricQueryService;
import com.goldys.platform.semantic.catalog.MetricResult;
import com.goldys.platform.semantic.catalog.TimeGrain;
import com.goldys.platform.semantic.catalog.TimeRange;
import com.goldys.platform.semantic.catalog.TimeSeriesResult;
import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

@Service
public class StockCoverService {
  static final int MAX_HORIZON_DAYS = SeriesForecastClient.MAX_HORIZON_DAYS;
  static final int TOP_ITEMS = 15;
  static final int RANKING_DAYS = 56;
  static final int HISTORY_DAYS = 182;
  static final int PURCHASED_WITHIN_DAYS = 90;
  static final int OPEN_ORDER_LOOKBACK_DAYS = 21;
  static final Set<String> OPEN_ORDER_STATUSES = Set.of("NONE", "WAIT_FOR_PDF_INV");
  static final int MIN_LOSS_MEASURE_DAYS = 28;
  static final BigDecimal MIN_LOSS_MEASURE_POURED_PACKS = new BigDecimal("5");
  static final BigDecimal MIN_PLAUSIBLE_USE_RATIO = new BigDecimal("0.95");
  static final BigDecimal MAX_PLAUSIBLE_USE_RATIO = new BigDecimal("1.30");
  private static final BigDecimal MIN_COST_RATIO = new BigDecimal("0.5");
  private static final BigDecimal MAX_COST_RATIO = new BigDecimal("2");
  static final int SALES_FORECAST_MAX_AGE_DAYS = 3;
  private static final MathContext MC = MathContext.DECIMAL64;

  private final StockCoverQuery query;
  private final StockOrderQuery orders;
  private final SeriesForecastClient model;
  private final MetricQueryService metrics;
  private final ForecastRunRepository salesForecasts;
  private final TimesFmProperties timesFm;
  private final PermissionService permissions;
  private final Clock clock;
  private final Map<SeriesForecastClient.Request, SeriesForecastClient.Response> cache =
      new LinkedHashMap<>(4, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(
            Map.Entry<SeriesForecastClient.Request, SeriesForecastClient.Response> eldest) {
          return size() > 4;
        }
      };

  public StockCoverService(
      StockCoverQuery query,
      StockOrderQuery orders,
      SeriesForecastClient model,
      MetricQueryService metrics,
      ForecastRunRepository salesForecasts,
      TimesFmProperties timesFm,
      PermissionService permissions,
      @Qualifier("venueCalendarClock") Clock clock) {
    this.query = query;
    this.orders = orders;
    this.model = model;
    this.metrics = metrics;
    this.salesForecasts = salesForecasts;
    this.timesFm = timesFm;
    this.permissions = permissions;
    this.clock = clock;
  }

  public StockCoverForecast topItems(UserRole role, Integer requestedHorizon) {
    permissions.require(role, new ResourceKey("inventory.stock"), PermissionAction.READ);
    permissions.require(role, new ResourceKey("sale-items.metrics"), PermissionAction.READ);
    int horizon = requestedHorizon == null ? MAX_HORIZON_DAYS : requestedHorizon;
    if (horizon < 1 || horizon > MAX_HORIZON_DAYS)
      throw new IllegalArgumentException(
          "Item forecasts are limited to " + MAX_HORIZON_DAYS + " days ahead");

    LocalDate asOf = LocalDate.now(clock);
    LocalDate yesterday = asOf.minusDays(1);
    LocalDate historyFrom = asOf.minusDays(HISTORY_DAYS);
    LocalDate rankingFrom = asOf.minusDays(RANKING_DAYS);
    LocalDate lastDay = asOf.plusDays(horizon - 1L);
    List<String> notices = new ArrayList<>(baseNotices());

    StockUsage usage = query.usage(historyFrom, yesterday);
    Optional<CountSnapshot> count = query.latestCompleteCount(asOf);
    Optional<CountSnapshot> opening =
        count.flatMap(
            c ->
                query.earliestCompleteCount(
                    historyFrom, c.date().minusDays(MIN_LOSS_MEASURE_DAYS)));
    LocalDate receiptsFrom = asOf.minusDays(PURCHASED_WITHIN_DAYS);
    for (CountSnapshot snapshot :
        List.of(count, opening).stream().flatMap(Optional::stream).toList())
      if (snapshot.date().isBefore(receiptsFrom)) receiptsFrom = snapshot.date();
    List<Receipt> receipts = query.receipts(receiptsFrom, lastDay);
    Set<String> purchased = new java.util.HashSet<>();
    receipts.forEach(r -> purchased.add(r.stockCode()));

    List<Ranked> top = rank(usage, purchased, rankingFrom, yesterday);
    notices.add(coverageNotice(usage, rankingFrom, yesterday));
    if (count.isEmpty())
      notices.add("No complete stocktake in the last 120 days; expected on hand is unavailable");

    Map<String, Calibrated> calibrated = new HashMap<>();
    for (Ranked r : top)
      calibrated.put(
          r.usage().stockCode(),
          calibrate(
              r.usage(), opening.orElse(null), count.orElse(null), receipts, usage.tradingDates()));

    Map<String, SeriesForecastClient.Forecast> forecasts = new HashMap<>();
    String modelVersion = null;
    if (!top.isEmpty()) {
      Optional<SeriesForecastClient.Response> response =
          forecast(top, calibrated, usage.tradingDates(), historyFrom, yesterday, horizon, notices);
      if (response.isPresent()) {
        modelVersion = response.get().modelVersion();
        response.get().series().forEach(f -> forecasts.put(f.key(), f));
      }
    }

    List<StockOrderHeader> recentOrders =
        orders.ordersSince(asOf.minusDays(OPEN_ORDER_LOOKBACK_DAYS));
    int[] excludedLines = {0};
    List<Item> items = new ArrayList<>();
    for (int i = 0; i < top.size(); i++) {
      Ranked ranked = top.get(i);
      items.add(
          item(
              i + 1,
              ranked,
              calibrated.get(ranked.usage().stockCode()),
              count.orElse(null),
              receipts,
              forecasts.get(ranked.usage().stockCode()),
              openOrders(ranked.usage().supplierName(), recentOrders),
              asOf,
              horizon,
              excludedLines));
    }
    if (excludedLines[0] > 0)
      notices.add(
          excludedLines[0]
              + " stocktake or invoice lines for these items were left out because their unit"
              + " cost does not match the recipe's cost per pack, so their quantity unit is"
              + " uncertain");
    return new StockCoverForecast(
        asOf,
        horizon,
        MAX_HORIZON_DAYS,
        modelVersion,
        rankingFrom,
        yesterday,
        count.map(CountSnapshot::stocktakeId).orElse(null),
        count.map(CountSnapshot::date).orElse(null),
        items,
        notices);
  }

  record Ranked(StockItemUsage usage, BigDecimal volume, String volumeUnit) {}

  static List<Ranked> rank(StockUsage usage, Set<String> purchased, LocalDate from, LocalDate to) {
    List<Ranked> ranked = new ArrayList<>();
    for (StockItemUsage item : usage.items()) {
      BigDecimal perPack = item.volumePerPack();
      if (perPack == null || !purchased.contains(item.stockCode())) continue;
      BigDecimal packs = sum(item.packsByDate(), from, to);
      if (packs.signum() <= 0) continue;
      ranked.add(new Ranked(item, packs.multiply(perPack), item.volumeUnit()));
    }
    ranked.sort(
        Comparator.comparing(Ranked::volume).reversed().thenComparing(r -> r.usage().stockCode()));
    return ranked.stream().limit(TOP_ITEMS).toList();
  }

  record Calibrated(Loss loss, Map<LocalDate, BigDecimal> packsByDate) {}

  static Calibrated calibrate(
      StockItemUsage usage,
      CountSnapshot opening,
      CountSnapshot closing,
      List<Receipt> receipts,
      Set<LocalDate> tradingDates) {
    String code = usage.stockCode();
    if (opening == null || closing == null)
      return recipeAllowance(
          usage,
          "Needs two complete stocktakes at least "
              + MIN_LOSS_MEASURE_DAYS
              + " days apart in the last 6 months to measure loss");
    BigDecimal opened = countedPacks(opening.lines().get(code), usage.costPerPack());
    BigDecimal closed = countedPacks(closing.lines().get(code), usage.costPerPack());
    if (opened == null || closed == null)
      return recipeAllowance(
          usage,
          "Not counted under this stock code in both the "
              + opening.date()
              + " and "
              + closing.date()
              + " stocktakes");
    LocalDate lastDay = closing.date().minusDays(1);
    long missing =
        opening.date().datesUntil(closing.date()).filter(d -> !tradingDates.contains(d)).count();
    if (missing > 0)
      return recipeAllowance(
          usage, missing + " days between the stocktakes have no sales data to measure against");
    BigDecimal poured = sum(usage.pouredPacksByDate(), opening.date(), lastDay);
    if (poured.compareTo(MIN_LOSS_MEASURE_POURED_PACKS) < 0)
      return recipeAllowance(usage, "Too little was sold between the stocktakes to measure loss");
    BigDecimal received = BigDecimal.ZERO;
    for (Receipt r : receipts)
      if (r.stockCode().equals(code)
          && !r.date().isBefore(opening.date())
          && r.date().isBefore(closing.date())
          && r.quantity() != null
          && packPriced(r.unitCost(), usage.costPerPack())) received = received.add(r.quantity());
    BigDecimal used = opened.add(received).subtract(closed);
    BigDecimal ratio = used.divide(poured, MC);
    if (ratio.compareTo(MIN_PLAUSIBLE_USE_RATIO) < 0
        || ratio.compareTo(MAX_PLAUSIBLE_USE_RATIO) > 0)
      return recipeAllowance(
          usage,
          "Stocktakes and invoices show "
              + round(used).toPlainString()
              + " packs used against "
              + round(poured).toPlainString()
              + " poured, which is not plausible (check invoices and stock codes)");
    BigDecimal factor = ratio.max(BigDecimal.ONE);
    Map<LocalDate, BigDecimal> series = new TreeMap<>();
    usage.pouredPacksByDate().forEach((d, v) -> series.put(d, v.multiply(factor, MC)));
    return new Calibrated(
        loss(
            LossSource.MEASURED,
            factor,
            usage,
            opening.date(),
            closing.date(),
            round(used),
            round(poured),
            null),
        series);
  }

  private static Calibrated recipeAllowance(StockItemUsage usage, String note) {
    BigDecimal poured = sum(usage.pouredPacksByDate(), LocalDate.MIN, LocalDate.MAX);
    BigDecimal packs = sum(usage.packsByDate(), LocalDate.MIN, LocalDate.MAX);
    BigDecimal factor = poured.signum() > 0 ? packs.divide(poured, MC) : null;
    return new Calibrated(
        loss(LossSource.RECIPE, factor, usage, null, null, null, null, note), usage.packsByDate());
  }

  private static Loss loss(
      LossSource source,
      BigDecimal factor,
      StockItemUsage usage,
      LocalDate from,
      LocalDate to,
      BigDecimal used,
      BigDecimal poured,
      String note) {
    BigDecimal share =
        factor == null || factor.signum() <= 0
            ? null
            : BigDecimal.ONE.subtract(BigDecimal.ONE.divide(factor, MC));
    BigDecimal percent =
        share == null
            ? null
            : share.multiply(BigDecimal.valueOf(100)).setScale(1, RoundingMode.HALF_UP);
    BigDecimal perPack =
        share == null || usage.volumePerPack() == null
            ? null
            : round(share.multiply(usage.volumePerPack()));
    return new Loss(source, percent, perPack, usage.volumeUnit(), from, to, used, poured, note);
  }

  private static BigDecimal countedPacks(List<CountedLine> lines, BigDecimal costPerPack) {
    if (lines == null) return null;
    BigDecimal total = BigDecimal.ZERO;
    for (CountedLine line : lines)
      if (line.quantity() != null && packPriced(line.unitCost(), costPerPack))
        total = total.add(line.quantity());
    return total;
  }

  private Optional<SeriesForecastClient.Response> forecast(
      List<Ranked> top,
      Map<String, Calibrated> calibrated,
      Set<LocalDate> tradingDates,
      LocalDate from,
      LocalDate to,
      int horizon,
      List<String> notices) {
    if (!timesFm.enabled()) {
      notices.add("Forecasting is not enabled; usage forecasts are unavailable");
      return Optional.empty();
    }
    List<LocalDate> dates = from.datesUntil(to.plusDays(1)).toList();
    List<SeriesForecastClient.Series> series = new ArrayList<>();
    for (Ranked r : top) {
      Map<LocalDate, BigDecimal> packs = calibrated.get(r.usage().stockCode()).packsByDate();
      List<BigDecimal> values = new ArrayList<>(dates.size());
      for (LocalDate d : dates)
        values.add(tradingDates.contains(d) ? round(packs.getOrDefault(d, BigDecimal.ZERO)) : null);
      series.add(new SeriesForecastClient.Series(r.usage().stockCode(), values));
    }
    List<SeriesForecastClient.SalesDay> sales = salesForecast(to);
    if (sales.isEmpty())
      notices.add("No current sales forecast, so typical sales for each weekday are used instead");
    var request = new SeriesForecastClient.Request(dates, netSales(dates), sales, series, horizon);
    synchronized (cache) {
      var cached = cache.get(request);
      if (cached != null) return Optional.of(cached);
    }
    try {
      var response = model.forecast(request);
      synchronized (cache) {
        cache.put(request, response);
      }
      return Optional.of(response);
    } catch (ForecastModelException e) {
      notices.add("The forecasting service is unavailable; usage forecasts are not shown");
      return Optional.empty();
    }
  }

  private List<BigDecimal> netSales(List<LocalDate> dates) {
    MetricResult result =
        metrics.query(
            new MetricQuery(
                MetricId.SALES_NET,
                new TimeRange(dates.getFirst(), dates.getLast(), Calendar.CALENDAR),
                TimeGrain.DAY,
                Set.of(),
                null));
    if (!(result instanceof TimeSeriesResult net) || net.series().size() != 1)
      throw new IllegalStateException("Net sales must return exactly one time series");
    return ForecastSeriesAssembler.align(dates, net.series().getFirst().points());
  }

  private List<SeriesForecastClient.SalesDay> salesForecast(LocalDate yesterday) {
    List<ForecastOutcome> recent =
        salesForecasts.latestOutcomes(
            MetricId.SALES_NET.value(), yesterday.minusDays(SALES_FORECAST_MAX_AGE_DAYS));
    if (recent.isEmpty()) return List.of();
    LocalDate lastDay = yesterday.plusDays(MAX_HORIZON_DAYS);
    return recent.getLast().series().stream()
        .filter(d -> d.date().isAfter(yesterday) && !d.date().isAfter(lastDay))
        .filter(d -> d.quantiles().get("0.5") != null)
        .map(d -> new SeriesForecastClient.SalesDay(d.date(), d.quantiles().get("0.5")))
        .toList();
  }

  private Item item(
      int rank,
      Ranked ranked,
      Calibrated calibrated,
      CountSnapshot count,
      List<Receipt> receipts,
      SeriesForecastClient.Forecast forecast,
      List<OpenOrder> openOrders,
      LocalDate asOf,
      int horizon,
      int[] excludedLines) {
    StockItemUsage usage = ranked.usage();
    String code = usage.stockCode();
    BigDecimal costPerPack = usage.costPerPack();

    BigDecimal counted = null;
    BigDecimal received = null;
    BigDecimal used = null;
    BigDecimal onHand = null;
    if (count != null) {
      List<CountedLine> lines = count.lines().get(code);
      if (lines != null) {
        counted = BigDecimal.ZERO;
        for (CountedLine line : lines) {
          if (line.quantity() == null) continue;
          if (!packPriced(line.unitCost(), costPerPack)) {
            if (line.quantity().signum() != 0) excludedLines[0]++;
            continue;
          }
          counted = counted.add(line.quantity());
        }
        received = BigDecimal.ZERO;
        for (Receipt r : receipts) {
          if (!r.stockCode().equals(code)
              || r.date().isBefore(count.date())
              || !r.date().isBefore(asOf)
              || r.quantity() == null) continue;
          if (!packPriced(r.unitCost(), costPerPack)) {
            excludedLines[0]++;
            continue;
          }
          received = received.add(r.quantity());
        }
        used = sum(calibrated.packsByDate(), count.date(), asOf.minusDays(1));
        onHand = counted.add(received).subtract(used);
      }
    }

    Map<LocalDate, BigDecimal> deliveries = new TreeMap<>();
    for (Receipt r : receipts) {
      if (r.stockCode().equals(code)
          && !r.date().isBefore(asOf)
          && r.quantity() != null
          && packPriced(r.unitCost(), costPerPack))
        deliveries.merge(r.date(), r.quantity(), BigDecimal::add);
    }

    boolean hasForecast =
        forecast != null && forecast.dates() != null && !forecast.dates().isEmpty();
    Map<LocalDate, Integer> index = new HashMap<>();
    if (hasForecast)
      for (int i = 0; i < forecast.dates().size(); i++) index.put(forecast.dates().get(i), i);

    List<Day> days = new ArrayList<>();
    LocalDate firstShortfall = null;
    BigDecimal balance = onHand;
    for (int i = 0; i < horizon; i++) {
      LocalDate date = asOf.plusDays(i);
      Integer at = index.get(date);
      BigDecimal median = at == null ? null : quantile(forecast, "0.5", at);
      BigDecimal delivered = deliveries.getOrDefault(date, BigDecimal.ZERO);
      BigDecimal expected = balance;
      boolean shortfall =
          median != null && expected != null && median.compareTo(expected.add(delivered)) > 0;
      if (shortfall && firstShortfall == null) firstShortfall = date;
      days.add(
          new Day(
              date,
              round(median),
              round(at == null ? null : quantile(forecast, "0.1", at)),
              round(at == null ? null : quantile(forecast, "0.9", at)),
              round(delivered),
              round(expected),
              shortfall));
      balance = balance == null || median == null ? null : balance.add(delivered).subtract(median);
    }

    Status status;
    if (counted == null) status = Status.NO_COUNT;
    else if (!hasForecast) status = Status.NO_FORECAST;
    else if (firstShortfall == null) status = Status.OK;
    else status = openOrders.isEmpty() ? Status.SHORTFALL : Status.SHORTFALL_OPEN_ORDER;

    return new Item(
        rank,
        code,
        usage.description(),
        usage.supplierName(),
        usage.packSize(),
        usage.packUnit(),
        round(ranked.volume()),
        ranked.volumeUnit(),
        saleItems(usage, asOf.minusDays(RANKING_DAYS), asOf.minusDays(1)),
        round(counted),
        round(received),
        round(used),
        round(onHand),
        days,
        firstShortfall,
        status,
        openOrders,
        calibrated.loss());
  }

  static List<OpenOrder> openOrders(String supplier, List<StockOrderHeader> orders) {
    if (supplier == null || supplier.isBlank()) return List.of();
    String key = supplier.trim().toLowerCase(Locale.ROOT);
    return orders.stream()
        .filter(o -> !o.creditNote() && !o.template())
        .filter(o -> o.status() != null && OPEN_ORDER_STATUSES.contains(o.status()))
        .filter(o -> o.supplierName() != null)
        .filter(o -> o.supplierName().trim().toLowerCase(Locale.ROOT).equals(key))
        .map(o -> new OpenOrder(o.stockOrderNo(), o.orderDate(), o.status(), o.orderTotal()))
        .toList();
  }

  private static List<SaleItem> saleItems(StockItemUsage usage, LocalDate from, LocalDate to) {
    Map<String, BigDecimal> serves = new HashMap<>();
    usage
        .servesByDateAndItem()
        .forEach(
            (date, byItem) -> {
              if (!date.isBefore(from) && !date.isAfter(to))
                byItem.forEach((name, q) -> serves.merge(name, q, BigDecimal::add));
            });
    return serves.entrySet().stream()
        .filter(e -> e.getValue().signum() != 0)
        .sorted(Map.Entry.<String, BigDecimal>comparingByValue().reversed())
        .map(e -> new SaleItem(e.getKey(), e.getValue().stripTrailingZeros()))
        .toList();
  }

  static boolean packPriced(BigDecimal unitCost, BigDecimal costPerPack) {
    if (unitCost == null || costPerPack == null || costPerPack.signum() <= 0) return true;
    BigDecimal ratio = unitCost.divide(costPerPack, MC);
    return ratio.compareTo(MIN_COST_RATIO) >= 0 && ratio.compareTo(MAX_COST_RATIO) <= 0;
  }

  private static BigDecimal quantile(SeriesForecastClient.Forecast f, String q, int at) {
    List<BigDecimal> values = f.quantiles() == null ? null : f.quantiles().get(q);
    return values == null || at >= values.size() ? null : values.get(at);
  }

  private static BigDecimal sum(Map<LocalDate, BigDecimal> byDate, LocalDate from, LocalDate to) {
    return byDate.entrySet().stream()
        .filter(e -> !e.getKey().isBefore(from) && !e.getKey().isAfter(to))
        .map(Map.Entry::getValue)
        .filter(Objects::nonNull)
        .reduce(BigDecimal.ZERO, BigDecimal::add);
  }

  private static BigDecimal round(BigDecimal value) {
    return value == null ? null : value.setScale(3, RoundingMode.HALF_UP).stripTrailingZeros();
  }

  private static String coverageNotice(StockUsage usage, LocalDate from, LocalDate to) {
    BigDecimal serves = sum(usage.servesByDate(), from, to);
    BigDecimal converted = sum(usage.convertedServesByDate(), from, to);
    if (serves.signum() <= 0) return "No sales evidence in the ranking window";
    BigDecimal pct =
        converted.multiply(BigDecimal.valueOf(100)).divide(serves, 0, RoundingMode.HALF_UP);
    return pct
        + "% of items sold in the ranking window convert to stock through a CTB recipe; the rest"
        + " (no recipe link, ambiguous link or unconvertible units) are not counted as usage";
  }

  private static List<String> baseNotices() {
    return List.of(
        "Forecasts are limited to " + MAX_HORIZON_DAYS + " days (2 weeks) ahead",
        "Each item's forecast is its recent use per dollar of net sales, adjusted for the weekday,"
            + " applied to the net sales forecast",
        "Sizes are combined through CTB recipes: each pint, pot or jug is converted into the stock"
            + " item it draws on; quantities are stock packs (kegs, bottles, bags)",
        "Top items are the purchased stock items with the most volume used (litres or kg) in the"
            + " ranking window; counted (each) stock is not ranked",
        "Sub-recipe ingredients (sauces, batches) are not included in usage",
        "Loss (spillage, line cleaning, unrung pours) is measured per item from the earliest and"
            + " latest complete stocktakes in the last 6 months: opening count + invoices − closing"
            + " count, against what sales poured by recipe. Where it cannot be measured, the CTB"
            + " recipe's usable % is used instead",
        "Expected on hand treats the stocktake as opening stock on its date and adds invoices"
            + " dated on or after it",
        "CTB stock orders have no line detail, so an open order from an item's supplier is shown"
            + " but its quantity is unknown and is not added to expected stock",
        "These forecasts are calculated when viewed and are not stored for later comparison");
  }
}
