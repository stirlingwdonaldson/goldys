import type { SalesTrendResult } from "@/lib/api";
import { toNumber } from "@/lib/format";

/** Net sales for the range, only when every day in it has a figure; a partial sum is not a total. */
export function completeNetSales(trend: SalesTrendResult | null | undefined, from: string, to: string): number | null {
  if (!trend) return null;
  const days = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
  const inRange = trend.points.filter(point => point.date >= from && point.date <= to);
  if (inRange.length < days) return null;
  let total = 0;
  for (const point of inRange) {
    const value = toNumber(point.total);
    if (value === null) return null;
    total += value;
  }
  return Math.round(total * 100) / 100;
}
