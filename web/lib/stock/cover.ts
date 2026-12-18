import type { StockCoverForecast, StockCoverItem } from "@/lib/api/types";

export const NO_STOCKTAKE = "No complete stocktake to start from, so stock on hand is unknown";
export const NO_FORECAST = "No usage forecast this time, so run-out dates can't be worked out";
export const NO_ITEMS = "No stock items had recent usage to check";

export interface CoverCheck {
  short: StockCoverItem[];
  unchecked: StockCoverItem[];
  missing: string[];
  allClear: boolean;
}

export function coverCheck(forecast: StockCoverForecast): CoverCheck {
  const short = forecast.items.filter(item => item.status === "SHORTFALL" || item.status === "SHORTFALL_OPEN_ORDER");
  const unchecked = forecast.items.filter(item => item.status === "NO_COUNT" || item.status === "NO_FORECAST");
  const missing = [
    ...(forecast.stocktakeDate === null ? [NO_STOCKTAKE] : []),
    ...(forecast.modelVersion === null && forecast.items.length ? [NO_FORECAST] : []),
    ...(forecast.items.length ? [] : [NO_ITEMS]),
  ];
  return { short, unchecked, missing, allClear: !short.length && !unchecked.length && !missing.length };
}

export function uncheckedReason(item: StockCoverItem): string {
  return item.status === "NO_COUNT" ? "Not in the last complete count" : "No usage forecast";
}

export function coverCaveat(check: CoverCheck): string | null {
  if (check.missing.length) return check.missing.join(". ");
  if (!check.unchecked.length) return null;
  const count = check.unchecked.length;
  return `${count} ${count === 1 ? "item" : "items"} couldn't be checked for running out`;
}
