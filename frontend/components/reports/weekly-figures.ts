import type { StatDelta } from "@/components/data-display/stat-card";
import type { WeeklyReportRow } from "@/lib/api/types";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const parse = (iso: string) => {
  const m = ISO_DATE.exec(iso);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};

/** "Mon 7 – Sun 13 Dec 2026", repeating the month or year only when the week crosses one. */
export function formatWeekRange(start: string, end: string): string {
  const a = parse(start);
  const b = parse(end);
  if (!a || !b) return `${start} – ${end}`;
  const part = (d: Date, opts: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-AU", opts);
  const label = (d: Date, month: boolean, year: boolean) =>
    [part(d, { weekday: "short" }), d.getDate(), month ? part(d, { month: "short" }) : "", year ? d.getFullYear() : ""].filter(Boolean).join(" ");
  const sameYear = a.getFullYear() === b.getFullYear();
  const sameMonth = sameYear && a.getMonth() === b.getMonth();
  const first = label(a, !sameMonth, !sameYear);
  const last = label(b, true, true);
  return `${first} – ${last}`;
}

const known = (row: WeeklyReportRow | undefined): row is WeeklyReportRow & { total: number } =>
  !!row && row.status === "QUALIFIED" && row.total !== null;

/**
 * Week-on-week comparison in words. Returns undefined when either week has no value,
 * so a missing week is never compared as zero.
 */
export function weekOnWeek(current: WeeklyReportRow | undefined, previous: WeeklyReportRow | undefined, better: "up" | "down"): StatDelta | undefined {
  if (!known(current) || !known(previous)) return undefined;
  const change = current.total - previous.total;
  const stars = current.unit === "STARS";
  if (!stars && previous.total === 0) return undefined;
  const size = stars ? Math.abs(change) : Math.abs(change / previous.total);
  if (size < (stars ? 0.05 : 0.005)) return { label: "Same as the week before", direction: "flat", tone: "neutral" };
  const direction = change > 0 ? "up" : "down";
  const amount = stars ? `${size.toFixed(1)} stars` : `${Math.round(size * 100)}%`;
  return { label: `${direction === "up" ? "Up" : "Down"} ${amount} on the week before`, direction, tone: direction === better ? "good" : "bad" };
}
