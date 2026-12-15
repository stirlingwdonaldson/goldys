import type { LineGraphNode } from "@/lib/api/types";

function normalise(s: string): string {
  return s.trim().replace(/\s+/g, " ").toLowerCase();
}

export function displayProductName(productNameKey: string): string {
  const name = productNameKey.trim();
  return name ? name[0].toUpperCase() + name.slice(1) : name;
}

export function distinctStockCode(line: Pick<LineGraphNode, "productNameKey" | "stockCode">): string | null {
  if (!line.stockCode) return null;
  return normalise(line.stockCode) === normalise(line.productNameKey) ? null : line.stockCode;
}

export function lineMatchKey(line: Pick<LineGraphNode, "productNameKey" | "stockCode">): string {
  return line.stockCode ? `code:${normalise(line.stockCode)}` : `name:${normalise(line.productNameKey)}`;
}

export interface TotalsCheck {
  linesTotal: number;

  difference: number;
  matches: boolean;
}

export function checkTotals(lines: LineGraphNode[], headerExTax: number | null): TotalsCheck | null {
  if (lines.length === 0 || headerExTax == null) return null;
  const linesTotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const difference = headerExTax - linesTotal;
  const tolerance = Math.max(0.05, lines.length * 0.01);
  return { linesTotal, difference, matches: Math.abs(difference) <= tolerance };
}

export interface PriceChange {
  previousUnitCost: number;

  ratio: number;
}

const MIN_CHANGE = 0.005;

export function priceChanges(
  current: LineGraphNode[],
  previous: LineGraphNode[],
): Map<string, PriceChange> {
  const before = new Map<string, number>();
  for (const l of previous) {
    const key = lineMatchKey(l);
    if (!before.has(key) && l.unitCost != null) before.set(key, l.unitCost);
  }
  const changes = new Map<string, PriceChange>();
  for (const l of current) {
    const key = lineMatchKey(l);
    const previousUnitCost = before.get(key);
    if (previousUnitCost == null || previousUnitCost === 0 || l.unitCost == null) continue;
    const ratio = (l.unitCost - previousUnitCost) / previousUnitCost;
    if (Math.abs(ratio) >= MIN_CHANGE) changes.set(key, { previousUnitCost, ratio });
  }
  return changes;
}

export function dayBefore(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

export function relativeDue(isoDate: string, today: Date = new Date()): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const due = Date.UTC(y, m - 1, d);
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((due - now) / 86_400_000);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}
