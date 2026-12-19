import type { StockCoverItem, StockCoverLoss, StockCoverSaleItem, StockCoverStatus } from "@/lib/api";
import { formatDay, formatNumber, toNumber } from "@/lib/format";

export const STOCK_COVER_MAX_HORIZON_DAYS = 14;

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

export function forecastTotal(item: Pick<StockCoverItem, "days">): number | null {
  if (item.days.length === 0) return null;
  let total = 0;
  for (const day of item.days) {
    if (day.forecastPacks === null) return null;
    total += day.forecastPacks;
  }
  return Math.round(total * 1000) / 1000;
}

export function formatPacks(v: number | null) {
  return formatNumber(v, 1);
}

export function packLabel(item: Pick<StockCoverItem, "packSize" | "packUnit">): string | null {
  const size = toNumber(item.packSize);
  if (size === null || !item.packUnit) return null;
  return `${formatNumber(size, 3)} ${item.packUnit} per pack`;
}

export function saleItemLabel(sale: StockCoverSaleItem) {
  return `${sale.name} (${formatNumber(sale.serves)} ${sale.serves === 1 ? "serve" : "serves"})`;
}

export function lossAmount(loss: StockCoverLoss): string | null {
  if (loss.lossPercent === null) return null;
  const perPack = loss.lossPerPack !== null && loss.lossUnit ? `${formatNumber(loss.lossPerPack, 2)} ${loss.lossUnit} per pack, ` : "";
  return `${perPack}${formatNumber(loss.lossPercent, 1)}%`;
}

export function lossSummary(loss: StockCoverLoss): string {
  const amount = lossAmount(loss) ?? "unknown";
  if (loss.source === "MEASURED") {
    const window = loss.measuredFrom && loss.measuredTo ? ` between the ${formatDay(loss.measuredFrom)} and ${formatDay(loss.measuredTo)} stocktakes` : "";
    const evidence = loss.countedUsePacks !== null && loss.pouredPacks !== null
      ? `: ${formatNumber(loss.countedUsePacks, 1)} packs used against ${formatNumber(loss.pouredPacks, 1)} poured` : "";
    return `Loss ${amount}, measured${window}${evidence}.`;
  }
  return `Loss ${amount}, from the Cooking the Books recipe allowance${loss.note ? `. Not measured: ${loss.note}` : ""}.`;
}

export function shortfallCount(items: Pick<StockCoverItem, "status">[]) {
  return items.filter(item => isShortfall(item.status)).length;
}
