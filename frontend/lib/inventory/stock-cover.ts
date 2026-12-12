import type { StockCoverItem, StockCoverSaleItem, StockCoverStatus } from "@/lib/api";
import { formatNumber, toNumber } from "@/lib/format";

/** Hard product limit: stock-cover forecasts never look further ahead than this. */
export const STOCK_COVER_MAX_HORIZON_DAYS = 14;

/** Reads a horizon from the URL; anything outside 1–14 whole days falls back to the 14-day default. */
export function parseHorizon(value: string | null): number {
  const n = Number(value);
  return value !== null && Number.isInteger(n) && n >= 1 && n <= STOCK_COVER_MAX_HORIZON_DAYS ? n : STOCK_COVER_MAX_HORIZON_DAYS;
}

export const HORIZON_OPTIONS = Array.from({ length: STOCK_COVER_MAX_HORIZON_DAYS }, (_, i) => {
  const days = i + 1;
  return { value: String(days), label: days === 7 ? "7 days (1 week)" : days === 14 ? "14 days (2 weeks)" : days === 1 ? "1 day" : `${days} days` };
});

export interface StatusPresentation {
  label: string;
  variant: "failed" | "conflict" | "success" | "missing";
  description: string;
}

export const STOCK_COVER_STATUS: Record<StockCoverStatus, StatusPresentation> = {
  SHORTFALL: { label: "Shortfall", variant: "failed", description: "Forecast use is more than the stock expected on hand, and no open order from this supplier was found." },
  SHORTFALL_OPEN_ORDER: { label: "Shortfall · order open", variant: "conflict", description: "Forecast use is more than the stock expected on hand. An order from this supplier is open, but Cooking the Books does not say what or how much is on it." },
  OK: { label: "Covered", variant: "success", description: "Expected stock on hand covers the forecast for every day shown." },
  NO_COUNT: { label: "Not in latest count", variant: "missing", description: "This item was not in the latest complete stocktake, so stock on hand is unknown." },
  NO_FORECAST: { label: "No forecast", variant: "missing", description: "No usage forecast was produced (model unavailable or not enough history)." },
};

export function isShortfall(status: StockCoverStatus) {
  return status === "SHORTFALL" || status === "SHORTFALL_OPEN_ORDER";
}

/** Sum of daily medians. A partial sum would understate use, so any missing day makes the total missing. */
export function forecastTotal(item: Pick<StockCoverItem, "days">): number | null {
  if (item.days.length === 0) return null;
  let total = 0;
  for (const day of item.days) {
    if (day.forecastPacks === null) return null;
    total += day.forecastPacks;
  }
  return Math.round(total * 1000) / 1000;
}

/** Pack quantities to one decimal place; missing stays missing. */
export function formatPacks(v: number | null) {
  return formatNumber(v, 1);
}

/** "50 l keg-sized pack" style label: what one counted unit holds. */
export function packLabel(item: Pick<StockCoverItem, "packSize" | "packUnit">): string | null {
  const size = toNumber(item.packSize);
  if (size === null || !item.packUnit) return null;
  return `${formatNumber(size, 3)} ${item.packUnit} per pack`;
}

export function saleItemLabel(sale: StockCoverSaleItem) {
  return `${sale.name} (${formatNumber(sale.serves)} ${sale.serves === 1 ? "serve" : "serves"})`;
}

export function shortfallCount(items: Pick<StockCoverItem, "status">[]) {
  return items.filter(item => isShortfall(item.status)).length;
}
