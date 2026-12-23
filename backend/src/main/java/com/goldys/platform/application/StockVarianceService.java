package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.StockVarianceQuery;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class StockVarianceService {
  private static final ResourceKey RESOURCE = new ResourceKey("inventory.cost");
  static final int MAX_RANGE_DAYS = 400;
  static final List<String> BASIS =
      List.of(
          "Figures come from Cooking the Books' own variance report, between two usable counts of Goldy's Tavern - DTP. Each figure covers those stocktake dates, not the calendar week.",
          "Variance = counted stock − the stock CTB expected, times CTB's supplier cost. Minus means less stock than expected.",
          "Food is CTB GL code 500 and Bev is 502: the stock item's code, else its supplier's. Kegs are shown apart from other Bev.",
          "An item with no quantity in either count is not counted and is left out. It is never treated as zero variance. A group is missing when fewer than half its items were counted.",
          "CTB can only expect stock to fall when a sale reaches it. Items with no sales recorded in CTB look like losses when they were sold.");

  private final StockVarianceQuery query;
  private final PermissionService permissions;

  public StockVarianceService(StockVarianceQuery query, PermissionService permissions) {
    this.query = query;
    this.permissions = permissions;
  }

  public StockVariance variance(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    if (from.isAfter(to) || ChronoUnit.DAYS.between(from, to) > MAX_RANGE_DAYS)
      throw new IllegalArgumentException("Invalid date range");
    var found = query.periods(from, to);
    return new StockVariance(from, to, found.periods(), found.skippedStocktakes(), BASIS);
  }

  public record StockVariance(
      LocalDate from,
      LocalDate to,
      List<StockVarianceQuery.Period> periods,
      List<String> skippedStocktakes,
      List<String> basis) {}
}
