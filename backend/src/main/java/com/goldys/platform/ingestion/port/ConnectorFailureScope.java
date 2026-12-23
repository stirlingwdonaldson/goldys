package com.goldys.platform.ingestion.port;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public record ConnectorFailureScope(String scope, String failureType, List<UUID> retainedRawIds) {
  private static final Set<String> DATASETS =
      Set.of(
          "daily-sales",
          "ctb-sale-items",
          "ctb-sale-recipe-links",
          "ctb-recipes",
          "ctb-stocks",
          "ctb-stocktakes",
          "ctb-wastage",
          "ctb-invoices-ajax",
          "ctb-suppliers",
          "ctb-stock-orders",
          "ctb-stock-variance",
          "ctb-statements",
          "ctb-reference-data",
          "ctb-recipe-refresh",
          "ctb-recipe-cost",
          "stocktake-headers",
          "wastage-headers",
          "recipe-headers");

  public ConnectorFailureScope {
    if (!valid(scope)) throw new IllegalArgumentException("Unsupported failure scope");
    failureType =
        failureType != null && failureType.matches("[A-Z][A-Z0-9_]{0,63}")
            ? failureType
            : "UNCLASSIFIED_SOURCE_FAILURE";
    if (retainedRawIds.size() > 250)
      throw new IllegalArgumentException("Too many retained references");
    retainedRawIds = List.copyOf(retainedRawIds);
  }

  private static boolean valid(String scope) {
    if (scope == null || scope.length() > 80) return false;
    if (DATASETS.contains(scope)) return true;
    if (scope.matches("sale-items:[0-9]{4}-[0-9]{2}-[0-9]{2}")) {
      try {
        LocalDate.parse(scope.substring(11));
        return true;
      } catch (java.time.DateTimeException ignored) {
        return false;
      }
    }
    return scope.matches("ctb-(stocktake-detail|wastage-detail|recipe-ingredients)#[0-9]{1,10}");
  }
}
