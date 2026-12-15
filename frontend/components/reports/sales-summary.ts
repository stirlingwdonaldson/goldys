import type { StatDelta } from "@/components/data-display/stat-card";
import type { SalesTrendPoint } from "@/lib/api";
import { formatShortDay, toNumber } from "@/lib/format";

export interface SalesWindow {
  /** Sum of recorded days only; null when no day in the window has a value. */
  total: number | null;
  recorded: number;
  days: number;
}

const window = (points: SalesTrendPoint[]): SalesWindow => {
  const values = points.map(p => toNumber(p.total)).filter((v): v is number => v !== null);
  return { total: values.length ? values.reduce((a, b) => a + b, 0) : null, recorded: values.length, days: points.length };
};

function change(now: number | null, before: number | null, label: string): StatDelta | undefined {
  if (now === null || before === null || before === 0) return undefined;
  const ratio = (now - before) / Math.abs(before);
  if (Math.abs(ratio) < 0.005) return { label: `Same as ${label}`, direction: "flat", tone: "neutral" };
  const up = ratio > 0;
  return { label: `${up ? "Up" : "Down"} ${Math.round(Math.abs(ratio) * 100)}% on ${label}`, direction: up ? "up" : "down", tone: up ? "good" : "bad" };
}

/**
 * Headline takings from the resolved daily trend: the latest recorded day against the same
 * weekday a week earlier, and the last seven days against the seven before. Comparisons are
 * only made between fully recorded windows, so a missing day never reads as a fall in sales.
 */
export function summariseSales(points: SalesTrendPoint[]) {
  const lastIndex = points.findLastIndex(p => toNumber(p.total) !== null);
  const latest = lastIndex >= 0 ? points[lastIndex] : undefined;
  const latestValue = latest ? toNumber(latest.total) : null;
  const weekEarlier = lastIndex >= 7 ? points[lastIndex - 7] : undefined;
  const end = lastIndex >= 0 ? lastIndex + 1 : points.length;
  const last7 = window(points.slice(Math.max(0, end - 7), end));
  const prior7 = end >= 14 ? window(points.slice(end - 14, end - 7)) : undefined;
  const complete = (w?: SalesWindow) => (w && w.days === 7 && w.recorded === 7 ? w.total : null);
  return {
    latest: latest ? { date: latest.date, total: latestValue, delta: weekEarlier ? change(latestValue, toNumber(weekEarlier.total), formatShortDay(weekEarlier.date)) : undefined } : undefined,
    last7: { ...last7, delta: change(complete(last7), complete(prior7), "the 7 days before") },
    period: window(points),
  };
}
