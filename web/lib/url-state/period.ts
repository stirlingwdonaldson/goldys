export type Period =
  | { grain: "week"; start: string }
  | { grain: "month"; month: string }
  | { grain: "fy"; endYear: number }
  | { grain: "range"; start: string; end: string };

export interface DateRange {
  start: string;
  end: string;
}

export const VENUE_TIME_ZONE = "Australia/Melbourne";

const DAY_MS = 86_400_000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const WEEK = /^week:(\d{4}-\d{2}-\d{2})$/;
const MONTH = /^month:(\d{4})-(\d{2})$/;
const FY = /^fy:(\d{4})$/;
const RANGE = /^range:(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/;

function toDate(iso: string): Date | null {
  if (!ISO_DATE.test(iso)) return null;
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso ? null : date;
}

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isIsoDate(value: string): boolean {
  return toDate(value) !== null;
}

export function addDays(iso: string, days: number): string {
  return toIso(new Date(toDate(iso)!.getTime() + days * DAY_MS));
}

export function rangeDays(range: DateRange): number {
  return Math.round((toDate(range.end)!.getTime() - toDate(range.start)!.getTime()) / DAY_MS) + 1;
}

export function venueToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: VENUE_TIME_ZONE }).format(now);
}

export function weekOf(isoDate: string): Extract<Period, { grain: "week" }> {
  const date = toDate(isoDate);
  if (!date) throw new Error(`Not a calendar date: ${isoDate}`);
  return { grain: "week", start: addDays(isoDate, -((date.getUTCDay() + 6) % 7)) };
}

function monthOf(isoDate: string, shift = 0): Extract<Period, { grain: "month" }> {
  const [year, month] = isoDate.split("-").map(Number);
  const index = year * 12 + (month - 1) + shift;
  return { grain: "month", month: `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}` };
}

export function financialYearEnding(isoDate: string): number {
  const [year, month] = isoDate.split("-").map(Number);
  return month >= 7 ? year + 1 : year;
}

export function periodRange(period: Period): DateRange {
  switch (period.grain) {
    case "week":
      return { start: period.start, end: addDays(period.start, 6) };
    case "month": {
      const start = `${period.month}-01`;
      return { start, end: addDays(`${monthOf(start, 1).month}-01`, -1) };
    }
    case "fy":
      return { start: `${period.endYear - 1}-07-01`, end: `${period.endYear}-06-30` };
    case "range":
      return { start: period.start, end: period.end };
  }
}

export function periodFromRange(range: DateRange): Period {
  const candidates: Period[] = [
    weekOf(range.start),
    monthOf(range.start),
    { grain: "fy", endYear: financialYearEnding(range.start) },
  ];
  const match = candidates.find(candidate => {
    const bounds = periodRange(candidate);
    return bounds.start === range.start && bounds.end === range.end;
  });
  return match ?? { grain: "range", start: range.start, end: range.end };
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
  if (fy) return { grain: "fy", endYear: Number(fy[1]) };
  const range = RANGE.exec(value);
  if (range && toDate(range[1]) && toDate(range[2]) && range[1] <= range[2]) {
    return periodFromRange({ start: range[1], end: range[2] });
  }
  return null;
}

export function serializePeriod(period: Period): string {
  switch (period.grain) {
    case "week": return `week:${period.start}`;
    case "month": return `month:${period.month}`;
    case "fy": return `fy:${period.endYear}`;
    case "range": return `range:${period.start}..${period.end}`;
  }
}

export function samePeriod(a: Period, b: Period): boolean {
  return serializePeriod(a) === serializePeriod(b);
}

export function periodPresets(today: string): { label: string; period: Period }[] {
  const thisWeek = weekOf(today);
  const fy = financialYearEnding(today);
  const yesterday = addDays(today, -1);
  return [
    { label: "Today", period: { grain: "range", start: today, end: today } },
    { label: "Yesterday", period: { grain: "range", start: yesterday, end: yesterday } },
    { label: "This week", period: thisWeek },
    { label: "Last week", period: { grain: "week", start: addDays(thisWeek.start, -7) } },
    { label: "This month", period: monthOf(today) },
    { label: "Last month", period: monthOf(today, -1) },
    { label: "This financial year", period: { grain: "fy", endYear: fy } },
    { label: "Last financial year", period: { grain: "fy", endYear: fy - 1 } },
  ];
}

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function dateParts(iso: string): { day: number; month: string; year: number } {
  const [year, month, day] = iso.split("-").map(Number);
  return { day, month: MONTHS[month - 1].slice(0, 3), year };
}

export function formatDay(iso: string, withYear: boolean): string {
  const { day, month, year } = dateParts(iso);
  return withYear ? `${day} ${month} ${year}` : `${day} ${month}`;
}

const WEEKDAY = new Intl.DateTimeFormat("en-AU", { weekday: "short", timeZone: "UTC" });

export function dayLabel(iso: string): string {
  return `${WEEKDAY.format(new Date(`${iso}T00:00:00Z`))} ${formatDay(iso, false)}`;
}

function formatRange(start: string, end: string): string {
  if (start === end) return formatDay(start, true);
  const a = dateParts(start);
  const b = dateParts(end);
  if (a.year !== b.year) return `${formatDay(start, true)} – ${formatDay(end, true)}`;
  if (a.month !== b.month) return `${formatDay(start, false)} – ${formatDay(end, true)}`;
  return `${a.day}–${b.day} ${b.month} ${b.year}`;
}

export function periodLabel(period: Period, today: string): string {
  const preset = periodPresets(today).find(candidate => samePeriod(candidate.period, period));
  if (preset) return preset.label;
  switch (period.grain) {
    case "week":
      return `Week of ${formatDay(period.start, false)}`;
    case "month": {
      const [year, month] = period.month.split("-").map(Number);
      return `${MONTHS[month - 1]} ${year}`;
    }
    case "fy":
      return `FY ${period.endYear - 1}/${String(period.endYear).slice(2)}`;
    case "range":
      return formatRange(period.start, period.end);
  }
}
