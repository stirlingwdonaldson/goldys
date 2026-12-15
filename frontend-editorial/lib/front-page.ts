import { formatCurrency, toNumber } from "@/lib/format";
import type { LatestSales, SalesTrendPoint } from "@/lib/api";
import type { StatDelta } from "@/components/data-display/stat-card";

const WEEKDAY = new Intl.DateTimeFormat("en-AU", { weekday: "long", timeZone: "UTC" });

function weekdayOf(iso: string): string {
  return WEEKDAY.format(new Date(`${iso}T00:00:00Z`));
}

function shiftDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Change against the same weekday a week earlier, when both values are known. */
export function sameDayLastWeek(latest: LatestSales, trend: SalesTrendPoint[]): StatDelta | null {
  const now = toNumber(latest.total);
  if (!latest.date || now === null) return null;
  const prior = trend.find((p) => p.date === shiftDays(latest.date!, -7));
  const before = prior ? toNumber(prior.total) : null;
  if (before === null || before === 0) return null;
  const change = (now - before) / before;
  const pct = Math.round(Math.abs(change) * 100);
  if (pct === 0) return { label: `level with last ${weekdayOf(latest.date)}`, direction: "flat", tone: "neutral" };
  return {
    label: `${pct}% ${change > 0 ? "up on" : "down on"} last ${weekdayOf(latest.date)}`,
    direction: change > 0 ? "up" : "down",
    tone: change > 0 ? "good" : "bad",
  };
}

/**
 * The front-page headline, written from the data. Missing sales say so rather than
 * implying a zero; the attention count is only claimed when the queue loaded.
 */
export function frontPageHeadline(latest: LatestSales, delta: StatDelta | null, needs: { total: number; urgent: number } | null): string {
  const total = toNumber(latest.total);
  const sales = !latest.date
    ? "No completed trading day yet"
    : total === null
      ? `${weekdayOf(latest.date)}'s takings aren't in yet`
      : `${weekdayOf(latest.date)} took ${formatCurrency(total, { cents: false })}${delta && delta.direction !== "flat" ? `, ${delta.label}` : ""}`;
  if (needs === null) return `${sales}.`;
  if (needs.total === 0) return `${sales}. Nothing needs you.`;
  const things = `${needs.total} ${needs.total === 1 ? "thing needs" : "things need"} you`;
  return `${sales}. ${things}${needs.urgent ? `, ${needs.urgent} urgent` : ""}.`;
}
