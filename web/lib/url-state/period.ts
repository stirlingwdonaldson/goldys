export type Period =
  | { grain: "week"; start: string }
  | { grain: "month"; month: string }
  | { grain: "fy"; endYear: number };

export const VENUE_TIME_ZONE = "Australia/Melbourne";

const DAY_MS = 86_400_000;
const WEEK = /^week:(\d{4}-\d{2}-\d{2})$/;
const MONTH = /^month:(\d{4})-(\d{2})$/;
const FY = /^fy:(\d{4})$/;

function toDate(iso: string): Date | null {
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso ? null : date;
}

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function venueToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: VENUE_TIME_ZONE }).format(now);
}

export function weekOf(isoDate: string): Period {
  const date = toDate(isoDate);
  if (!date) throw new Error(`Not a calendar date: ${isoDate}`);
  const sinceMonday = (date.getUTCDay() + 6) % 7;
  return { grain: "week", start: toIso(new Date(date.getTime() - sinceMonday * DAY_MS)) };
}

export function parsePeriod(value: string): Period | null {
  const week = WEEK.exec(value);
  if (week) {
    const date = toDate(week[1]);
    return date && date.getUTCDay() === 1 ? { grain: "week", start: week[1] } : null;
  }
  const month = MONTH.exec(value);
  if (month) {
    const m = Number(month[2]);
    return m >= 1 && m <= 12 ? { grain: "month", month: `${month[1]}-${month[2]}` } : null;
  }
  const fy = FY.exec(value);
  return fy ? { grain: "fy", endYear: Number(fy[1]) } : null;
}

export function serializePeriod(period: Period): string {
  switch (period.grain) {
    case "week": return `week:${period.start}`;
    case "month": return `month:${period.month}`;
    case "fy": return `fy:${period.endYear}`;
  }
}

export function samePeriod(a: Period, b: Period): boolean {
  return serializePeriod(a) === serializePeriod(b);
}

function shiftWeek(start: string, weeks: number): Period {
  return { grain: "week", start: toIso(new Date(toDate(start)!.getTime() + weeks * 7 * DAY_MS)) };
}

function shiftMonth(today: string, months: number): Period {
  const [year, month] = today.split("-").map(Number);
  const index = year * 12 + (month - 1) + months;
  return { grain: "month", month: `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}` };
}

function financialYearEnding(today: string): number {
  const [year, month] = today.split("-").map(Number);
  return month >= 7 ? year + 1 : year;
}

export function periodOptions(today: string): Period[] {
  const thisWeek = weekOf(today) as Extract<Period, { grain: "week" }>;
  const weeks = Array.from({ length: 8 }, (_, i) => shiftWeek(thisWeek.start, -i));
  const fy = financialYearEnding(today);
  return [
    ...weeks,
    shiftMonth(today, 0),
    shiftMonth(today, -1),
    { grain: "fy", endYear: fy },
    { grain: "fy", endYear: fy - 1 },
  ];
}

const dayMonth = new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", timeZone: "UTC" });
const monthYear = new Intl.DateTimeFormat("en-AU", { month: "long", year: "numeric", timeZone: "UTC" });

export function periodLabel(period: Period, today: string): string {
  switch (period.grain) {
    case "week": {
      const thisWeek = weekOf(today);
      if (samePeriod(period, thisWeek)) return "This week";
      if (samePeriod(period, shiftWeek((thisWeek as { start: string }).start, -1))) return "Last week";
      return `Week of ${dayMonth.format(toDate(period.start)!)}`;
    }
    case "month":
      return monthYear.format(toDate(`${period.month}-01`)!);
    case "fy":
      return `FY ${period.endYear - 1}/${String(period.endYear).slice(2)}`;
  }
}
