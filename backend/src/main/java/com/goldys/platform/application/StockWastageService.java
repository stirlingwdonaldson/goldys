package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.StockWastageQuery;
import com.goldys.platform.semantic.StockWastageQuery.StocktakeHeader;
import com.goldys.platform.semantic.StockWastageQuery.StocktakeLine;
import com.goldys.platform.semantic.StockWastageQuery.WastageLine;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;

@Service
public class StockWastageService {
  private static final DateTimeFormatter DAY =
      DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);
  static final int MAX_RANGE_DAYS = 400;
  static final int MAX_WASTAGE_LINES = 5000;
  static final int MAX_STOCKTAKES = 500;
  static final int MAX_STOCKTAKE_LINES = 5000;

  private static final String SOURCE_NOTICE =
      "Recorded in Cooking the Books; waste or counts not entered there are not shown";
  private static final String VALUE_NOTICE =
      "Values are source unit cost × quantity with an unverified currency, tax and valuation basis";

  private final StockWastageQuery query;
  private final PermissionService permissions;

  public StockWastageService(StockWastageQuery query, PermissionService permissions) {
    this.query = query;
    this.permissions = permissions;
  }

  public WastagePage wastage(UserRole role, LocalDate from, LocalDate to) {
    authorize(role);
    requireRange(from, to);
    List<WastageLine> rows = query.wastageLines(from, to, MAX_WASTAGE_LINES + 1);
    boolean truncated = rows.size() > MAX_WASTAGE_LINES;
    List<String> notices = new ArrayList<>(List.of(SOURCE_NOTICE, VALUE_NOTICE));
    if (truncated)
      notices.add(
          "Incomplete: more than " + MAX_WASTAGE_LINES + " lines; narrow the range to see all");
    return new WastagePage(
        from, to, rows.stream().limit(MAX_WASTAGE_LINES).toList(), truncated, notices);
  }

  public StocktakeList stocktakes(UserRole role, LocalDate from, LocalDate to) {
    authorize(role);
    requireRange(from, to);
    List<StocktakeHeader> rows = query.stocktakes(from, to, MAX_STOCKTAKES + 1);
    boolean truncated = rows.size() > MAX_STOCKTAKES;
    List<String> notices =
        new ArrayList<>(
            List.of(
                SOURCE_NOTICE,
                "A count is stock on hand at its stocktake date, not a running balance",
                VALUE_NOTICE));
    if (truncated)
      notices.add("Incomplete: more than " + MAX_STOCKTAKES + " stocktakes; narrow the range");
    rows.stream()
        .limit(MAX_STOCKTAKES)
        .filter(r -> StockWastageQuery.linesMissing(r.sourceTotalValue(), r.knownLineValue()))
        .map(StockWastageService::linesMissingNotice)
        .forEach(notices::add);
    return new StocktakeList(
        from, to, rows.stream().limit(MAX_STOCKTAKES).toList(), truncated, notices);
  }

  public StocktakeLines stocktakeLines(UserRole role, int stocktakeId) {
    authorize(role);
    if (stocktakeId < 1) throw new IllegalArgumentException("Invalid stocktake");
    List<StocktakeLine> rows = query.stocktakeLines(stocktakeId, MAX_STOCKTAKE_LINES + 1);
    boolean truncated = rows.size() > MAX_STOCKTAKE_LINES;
    List<String> notices = new ArrayList<>(List.of(VALUE_NOTICE));
    if (truncated) notices.add("Incomplete: more than " + MAX_STOCKTAKE_LINES + " count lines");
    return new StocktakeLines(
        stocktakeId, rows.stream().limit(MAX_STOCKTAKE_LINES).toList(), truncated, notices);
  }

  private static String linesMissingNotice(StocktakeHeader row) {
    return String.format(
        Locale.ENGLISH,
        "Incomplete: stocktake %d on %s totals $%,.0f in CTB, but the lines CTB sent add up to $%,.0f",
        row.stocktakeId(),
        row.date().format(DAY),
        row.sourceTotalValue(),
        row.knownLineValue() == null ? BigDecimal.ZERO : row.knownLineValue());
  }

  private void authorize(UserRole role) {
    permissions.require(role, new ResourceKey("inventory.stock"), PermissionAction.READ);
    permissions.require(role, new ResourceKey("inventory.cost"), PermissionAction.READ);
  }

  private static void requireRange(LocalDate from, LocalDate to) {
    if (from == null
        || to == null
        || from.isAfter(to)
        || ChronoUnit.DAYS.between(from, to) > MAX_RANGE_DAYS)
      throw new IllegalArgumentException("Invalid date range");
  }

  public record WastagePage(
      LocalDate from,
      LocalDate to,
      List<WastageLine> lines,
      boolean truncated,
      List<String> notices) {}

  public record StocktakeList(
      LocalDate from,
      LocalDate to,
      List<StocktakeHeader> stocktakes,
      boolean truncated,
      List<String> notices) {}

  public record StocktakeLines(
      int stocktakeId, List<StocktakeLine> lines, boolean truncated, List<String> notices) {}
}
