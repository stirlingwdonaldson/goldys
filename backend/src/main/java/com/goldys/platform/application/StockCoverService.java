package com.goldys.platform.application;

import com.goldys.platform.application.StockCoverForecast.Day;
import com.goldys.platform.application.StockCoverForecast.Item;
import com.goldys.platform.application.StockCoverForecast.OpenOrder;
import com.goldys.platform.application.StockCoverForecast.SaleItem;
import com.goldys.platform.application.StockCoverForecast.Status;
import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.forecasting.ForecastModelException;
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

/**
 * Forecasts daily usage of the top purchased stock items for up to two weeks and flags days where
 * forecast usage exceeds the stock expected on hand.
 *
 * <p>Expected on hand = latest complete stocktake (treated as opening stock on its date) + invoice
 * quantities dated on or after the count − recipe usage from sales since the count. Forecasts are
 * computed on request and not persisted, so they are not issued forecasts that can later be
 * compared with actuals.
 */
@Service
public class StockCoverService {
  static final int MAX_HORIZON_DAYS = SeriesForecastClient.MAX_HORIZON_DAYS;
  static final int TOP_ITEMS = 15;
  static final int RANKING_DAYS = 56;
  static final int HISTORY_DAYS = 182;
  static final int PURCHASED_WITHIN_DAYS = 90;
  static final int OPEN_ORDER_LOOKBACK_DAYS = 21;
  // CTB statuses for a stock order whose invoice has not arrived. INVOICE_SENT is invoiced and
  // NOT_EXPECTED is closed without an invoice; any other status is not treated as open.
  static final Set<String> OPEN_ORDER_STATUSES = Set.of("NONE", "WAIT_FOR_PDF_INV");
  // A stocktake or invoice quantity is taken as packs only when its unit cost is close to the
  // recipe's cost per pack; a carton-priced or per-ml line would otherwise be miscounted.
  private static final BigDecimal MIN_COST_RATIO = new BigDecimal("0.5");
  private static final BigDecimal MAX_COST_RATIO = new BigDecimal("2");
  private static final List<String> QUANTILES = List.of("0.1", "0.5", "0.9");
  private static final MathContext MC = MathContext.DECIMAL64;

  private final StockCoverQuery query;
  private final StockOrderQuery orders;
  private final SeriesForecastClient model;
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
      TimesFmProperties timesFm,
      PermissionService permissions,
      @Qualifier("venueCalendarClock") Clock clock) {
    this.query = query;
    this.orders = orders;
    this.model = model;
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
    LocalDate receiptsFrom = asOf.minusDays(PURCHASED_WITHIN_DAYS);
    if (count.isPresent() && count.get().date().isBefore(receiptsFrom))
      receiptsFrom = count.get().date();
    List<Receipt> receipts = query.receipts(receiptsFrom, lastDay);
    Set<String> purchased = new java.util.HashSet<>();
    receipts.forEach(r -> purchased.add(r.stockCode()));

    List<Ranked> top = rank(usage, purchased, rankingFrom, yesterday);
    notices.add(coverageNotice(usage, rankingFrom, yesterday));
    if (count.isEmpty())
      notices.add("No complete stocktake in the last 120 days; expected on hand is unavailable");

    Map<String, SeriesForecastClient.Forecast> forecasts = new HashMap<>();
    String modelVersion = null;
    if (!top.isEmpty()) {
      Optional<SeriesForecastClient.Response> response =
          forecast(top, usage.tradingDates(), historyFrom, yesterday, horizon, notices);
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

  private Optional<SeriesForecastClient.Response> forecast(
      List<Ranked> top,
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
      List<BigDecimal> values = new ArrayList<>(dates.size());
      for (LocalDate d : dates)
        // A trading day with no sale of the item is genuine zero usage; a day with no sales
        // evidence at all stays missing.
        values.add(
            tradingDates.contains(d)
                ? r.usage().packsByDate().getOrDefault(d, BigDecimal.ZERO)
                : null);
      series.add(new SeriesForecastClient.Series(r.usage().stockCode(), dates, values));
    }
    var request = new SeriesForecastClient.Request(series, horizon, QUANTILES);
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

  private Item item(
      int rank,
      Ranked ranked,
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
        used = sum(usage.packsByDate(), count.date(), asOf.minusDays(1));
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
      // Once a day has no forecast the running balance can no longer be projected.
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
        openOrders);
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
        "Sizes are combined through CTB recipes: each pint, pot or jug is converted into the stock"
            + " item it draws on; quantities are stock packs (kegs, bottles, bags)",
        "Top items are the purchased stock items with the most volume used (litres or kg) in the"
            + " ranking window; counted (each) stock is not ranked",
        "Sub-recipe ingredients (sauces, batches) are not included in usage",
        "Expected on hand treats the stocktake as opening stock on its date and adds invoices"
            + " dated on or after it",
        "CTB stock orders have no line detail, so an open order from an item's supplier is shown"
            + " but its quantity is unknown and is not added to expected stock",
        "These forecasts are calculated when viewed and are not stored for later comparison");
  }
}
