import type { Api } from "./types";

export const MEMOIZED_READS = new Set<keyof Api>([
  "currentUser", "getVenueSettings", "listUsers",
  "getWeeklyReport", "getLabourSummary", "getLabourPercent", "getStaffShifts", "getDataCompleteness", "getTopItemStockCover", "getReservationSummary",
  "getWeeklyTargets", "listForecastRuns", "getForecastRun", "getForecastComparison", "listForecastMetrics", "getForecastAccuracy",
  "getReservationDays", "getReservationCovers", "getReviewOverview", "getReviewRatings", "getReviewAspects", "listReviews",
  "getPaymentMix", "getPlatformFigures",
  "getInventorySummary", "getInventoryLines", "getWastage", "getStocktakes", "getStocktakeLines", "getActualCogs", "getStockVariance",
  "listInvoices", "getInvoice", "getInvoiceById", "listInvoiceFlags", "getRecipes", "getRecipeComposition", "getRecipeDetails", "getInvoiceDocuments",
  "getTopSellers", "getSaleItemMix", "getDeletedSaleTotals", "listSaleItems", "listPayments", "listDeletedSales",
  "listAskThreads", "getAskThread",
  "listConnectorStatuses", "listConnectorFailures", "listReconciliationExceptions", "listProductExceptions",
  "getReconciliationRecord", "getProductRecord", "listResolutionRules", "getRecomputeStatus", "listReconciliationAudit",
]);

export function memoizeReads(api: Api): Api {
  const results = new Map<string, unknown>();
  const memoized = Object.entries(api).map(([name, member]) => {
    if (typeof member !== "function") return [name, member];
    const call = member as (...args: unknown[]) => unknown;
    if (!MEMOIZED_READS.has(name as keyof Api)) {
      return [name, (...args: unknown[]) => {
        results.clear();
        return call(...args);
      }];
    }
    return [name, (...args: unknown[]) => {
      const key = `${name}:${JSON.stringify(args)}`;
      if (!results.has(key)) results.set(key, call(...args));
      return results.get(key);
    }];
  });
  return Object.fromEntries(memoized) as Api;
}
