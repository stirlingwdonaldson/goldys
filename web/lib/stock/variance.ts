import type { Figure } from "@/components/metrics/figure";
import type { StockVariance, StockVarianceGroup, StockVarianceItem, StockVarianceKey, StockVariancePeriod } from "@/lib/api/types";
import { formatValue } from "@/lib/format";
import type { Scope } from "@/lib/url-state/parsers";
import { addDays, dayLabel } from "@/lib/url-state/period";

export const VARIANCE_LOOKBACK_DAYS = 35;
const LONGEST_RANGE_DAYS = 400;

export const VARIANCE_LABELS: Record<StockVarianceKey, string> = {
  BEV: "Bev without kegs",
  KEGS: "Kegs",
  FOOD: "Food",
  OTHER: "Not coded to Food or Bev",
};

const TILES: Record<Scope, StockVarianceKey[]> = { both: ["BEV", "KEGS", "FOOD"], bev: ["BEV", "KEGS"], food: ["FOOD"] };

export interface VarianceTile { key: StockVarianceKey; label: string; figure: Figure; direction?: string; note?: string }
export interface VarianceItem extends StockVarianceItem { id: string; group: StockVarianceKey }

export function varianceRange(start: string, end: string, today: string): { from: string; to: string } {
  const to = end < today ? end : today;
  const earliest = addDays(to, -VARIANCE_LOOKBACK_DAYS);
  const from = start < earliest ? start : earliest;
  const limit = addDays(to, -LONGEST_RANGE_DAYS);
  return { from: from < limit ? limit : from, to };
}

export function groupOf(period: StockVariancePeriod, key: StockVarianceKey): StockVarianceGroup | undefined {
  return period.groups.find(group => group.key === key);
}

export function periodDates(period: StockVariancePeriod): string {
  return `${dayLabel(period.openingDate)} to ${dayLabel(period.closingDate)}`;
}

export function missingReason(period: StockVariancePeriod, key: StockVarianceKey): string {
  return period.missingReason ?? groupOf(period, key)?.missingReason ?? "Not in Cooking the Books' report";
}

function warning(key: StockVarianceKey, group: StockVarianceGroup): string | null {
  if (!group.itemsWithoutSales) return null;
  const share = `${group.itemsWithoutSales} of ${group.itemsCounted}`;
  return key === "KEGS"
    ? `Don't read this as loss. CTB has no sales for ${share} kegs, so anything poured looks missing`
    : `CTB has no sales for ${share} items, so losses here may be stock you sold`;
}

function direction(value: number): string | undefined {
  return value < 0 ? "Less than expected" : value > 0 ? "More than expected" : undefined;
}

export function varianceTile(period: StockVariancePeriod, key: StockVarianceKey): VarianceTile {
  const label = VARIANCE_LABELS[key];
  const group = groupOf(period, key);
  if (!group || group.variance === null) return { key, label, figure: { kind: "missing", reason: missingReason(period, key) } };
  const text = warning(key, group);
  const all = group.itemsCounted + group.itemsNotCounted;
  return {
    key,
    label,
    direction: direction(group.variance),
    figure: { kind: "value", value: group.variance, note: text ? { kind: "partial", text } : undefined },
    note: [
      group.under !== null && group.over !== null
        ? `${formatValue(-group.under, "currency")} short, ${formatValue(group.over, "currency")} over` : null,
      `${group.itemsCounted} of ${all} items counted${group.itemsCountedOnce ? `, ${group.itemsCountedOnce} in only one of the two counts` : ""}`,
    ].filter(Boolean).join(". "),
  };
}

export function varianceTiles(period: StockVariancePeriod, scope: Scope): VarianceTile[] {
  return TILES[scope].map(key => varianceTile(period, key));
}

export function largestItems(period: StockVariancePeriod, scope: Scope): VarianceItem[] {
  return TILES[scope].flatMap(key => (groupOf(period, key)?.largest ?? []).map((item, index) => ({ ...item, group: key, id: `${key}-${index}` })))
    .sort((a, b) => TILES[scope].indexOf(a.group) - TILES[scope].indexOf(b.group) || Math.abs(b.variance) - Math.abs(a.variance));
}

export function newestFirst(variance: StockVariance): StockVariancePeriod[] {
  return [...variance.periods].sort((a, b) => b.closingDate.localeCompare(a.closingDate));
}
