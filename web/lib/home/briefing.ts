import { closesOf } from "@/lib/cash/cash";
import type { Comparison } from "@/components/metrics/comparisons";
import type { Polarity } from "@/components/metrics/delta";
import type { Figure } from "@/components/metrics/figure";
import type {
  DataCompleteness,
  LabourPercent,
  ReportingApi,
  ReservationSummary,
  StockCoverForecast,
  WeeklyReportWeek,
} from "@/lib/api/types";
import type { Unit } from "@/lib/format";
import { undelivered } from "@/lib/data/completeness";
import { LABOUR_SCOPE, shiftIssue } from "@/lib/labour/labour";
import { unapprovedNote } from "@/lib/labour/shifts";
import { coverCaveat, coverCheck } from "@/lib/stock/cover";
import { datesOf, dayList, mondaysBetween, salesBridge, salesWindow, sumTargets, type SalesWindow } from "@/lib/sales/sales";
import { wastageHeadline } from "@/lib/stock/stock";
import { addDays, formatDay, rangeDays, weekOf, type Period } from "@/lib/url-state/period";
import type { Scope } from "@/lib/url-state/parsers";

export interface Tile {
  key: "sales" | "labour" | "prime";
  label: string;
  unit: Unit;
  polarity: Polarity;
  figure: Figure;
  comparisons: Comparison[];
  qualification?: string;
  note?: { text: string; href?: string };
}

export interface HomeWindow extends SalesWindow {
  current: boolean;
  weeks: string[];
}

export interface NeedsYouEntry {
  id: string;
  title: string;
  detail: string;
  area: "stock" | "data";
}

export type WhatMoved =
  | { kind: "bridge"; target: number; actual: number; steps: { label: string; value: number }[] }
  | { kind: "notYetAvailable"; needs: string }
  | { kind: "missing"; reason: string };

export interface RestOfWeekModel {
  days: { date: string; booked: number | null; bookedLastYear: number | null }[];
  mayRunOut: string[];
  stockCaveat: string | null;
}

export interface AreaFigures {
  foodShare: number | null;
  bevShare: number | null;
  foodShareLastYear: number | null;
  fohPercent: number | null;
  bohPercent: number | null;
  wastagePercent: number | null;
  wastageLimit: number | null;
  bookedCovers: number | null;
  bookedCoversLastYear: number | null;
  takingsVariance: number | null;
}

export interface HomeBriefingModel {
  window: HomeWindow;
  updatedAt: string | null;
  verdict: Tile[];
  lastWeek: { start: string; tiles: Tile[] };
  needsYou: NeedsYouEntry[];
  whatMoved: WhatMoved;
  restOfWeek: RestOfWeekModel | null;
  areas: AreaFigures;
}

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LAST_YEAR = -364;
const SALES_ROW: Record<Scope, { actual: string; target: string }> = {
  both: { actual: "net_sales", target: "sales_target" },
  food: { actual: "food_sales", target: "food_target" },
  bev: { actual: "beverage_sales", target: "beverage_target" },
};
const PRIME_NEEDS = "Needs stock valuation from Cooking the Books";

export function homeWindow(period: Period, today: string): HomeWindow {
  const window = salesWindow(period, today);
  return { ...window, current: window.start <= today && !window.complete, weeks: mondaysBetween(window.start, window.end) };
}

function dayName(iso: string): string {
  return DAY_NAMES[(new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7];
}

function listDays(dates: readonly string[], window: HomeWindow): string {
  if (rangeDays(window) > 7) return dayList(dates);
  const names = dates.map(dayName);
  return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

function rowOf(week: WeeklyReportWeek | undefined, id: string) {
  return week?.rows.find(row => row.id === id);
}

type DayValues = Map<string, number | null>;

function dayValues(weeks: readonly WeeklyReportWeek[], id: string): DayValues {
  const values: DayValues = new Map();
  for (const week of weeks) {
    const row = rowOf(week, id);
    week.dates.forEach((date, index) => values.set(date, row?.days[index] ?? null));
  }
  return values;
}

function knownTotal(values: DayValues, dates: readonly string[]): number | null {
  const known = dates.map(date => values.get(date) ?? null).filter((value): value is number => value !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
}

function wholeWeeks(window: HomeWindow): boolean {
  return window.weeks[0] === window.start && addDays(window.weeks.at(-1)!, 6) === window.end;
}

function salesTile({ weeks, lastYear, window, scope, completeness }: {
  weeks: readonly WeeklyReportWeek[];
  lastYear: readonly WeeklyReportWeek[];
  window: HomeWindow;
  scope: Scope;
  completeness: DataCompleteness | null;
}): Tile {
  const ids = SALES_ROW[scope];
  const base = { key: "sales" as const, label: "Net sales", unit: "currency" as const, polarity: "higherIsBetter" as const };
  if (!window.cutoff) return { ...base, figure: { kind: "missing", reason: "No trading day has finished yet" }, comparisons: [] };
  if (!weeks.length) return { ...base, figure: { kind: "missing", reason: "Sales couldn't be loaded" }, comparisons: [] };
  const dates = datesOf(window.start, window.cutoff);
  const values = dayValues(weeks, ids.actual);
  const actual = knownTotal(values, dates);
  if (actual === null) return { ...base, figure: { kind: "missing", reason: "No sales recorded" }, comparisons: [] };
  const missing = dates.filter(date => (values.get(date) ?? null) === null);
  const known = dates.filter(date => !missing.includes(date));
  const before = dayValues(lastYear, ids.actual);
  const lastYearGaps = known.some(date => (before.get(addDays(date, LAST_YEAR)) ?? null) === null);
  const ly = lastYearGaps ? null : knownTotal(before, known.map(date => addDays(date, LAST_YEAR)));
  const whole = wholeWeeks(window);
  const target = window.complete && whole && !missing.length ? sumTargets(weeks, window.weeks, ids.target) : null;
  const conflicts = (completeness?.salesAgreement ?? [])
    .filter(day => day.conflict && day.date >= window.start && day.date <= window.cutoff!);
  const note = missing.length
    ? { kind: "partial" as const, text: `Sales: ${listDays(missing, window)} missing` }
    : conflicts.length ? { kind: "conflict" as const, text: `Sources disagree on ${listDays(conflicts.map(day => day.date), window)}` } : undefined;
  return {
    ...base,
    figure: { kind: "value", value: actual, note },
    comparisons: [
      ...(target === null ? [] : [{ kind: "target" as const, value: target }]),
      ...(ly === null ? [] : [{ kind: "lastYear" as const, value: ly }]),
    ],
    note: !window.complete ? { text: "Target to date needs the target split by day" }
      : !whole ? { text: "Target covers whole weeks only" }
      : missing.length ? { text: "Target needs every day's sales" } : undefined,
  };
}

function missingSourceDays(completeness: DataCompleteness | null, source: string, from: string, to: string): string[] {
  return (completeness?.days ?? [])
    .filter(day => day.source === source && day.date >= from && day.date <= to && undelivered(day))
    .map(day => day.date);
}

function labourTile({ labour, window, scope, completeness }: {
  labour: LabourPercent | null;
  window: HomeWindow;
  scope: Scope;
  completeness: DataCompleteness | null;
}): Tile {
  const base = {
    key: "labour" as const,
    label: "Labour %",
    unit: "percent" as const,
    polarity: "lowerIsBetter" as const,
    qualification: "Wages only",
    comparisons: [],
    note: { text: "No target set", href: "/plan/targets" },
  };
  if (scope !== "both") return { ...base, note: undefined, figure: { kind: "missing", reason: LABOUR_SCOPE } };
  if (!window.cutoff) return { ...base, figure: { kind: "missing", reason: "No trading day has finished yet" } };
  if (labour?.labourPercent != null) {
    const without = labour.excludedDays;
    const text = [without.length ? `Without ${listDays(without, window)}` : null, unapprovedNote(shiftIssue(labour.days, day => day.unapprovedShifts).shifts)].filter(Boolean).join(" · ");
    return { ...base, figure: { kind: "value", value: labour.labourPercent * 100, note: text ? { kind: "partial", text } : undefined } };
  }
  const gaps = missingSourceDays(completeness, "TANDA", window.start, window.cutoff);
  const reason = gaps.length ? `Wages: ${listDays(gaps, window)} missing` : labour ? "No day has both wages and net sales" : "Labour % couldn't be loaded";
  return { ...base, figure: { kind: "missing", reason } };
}

function primeTile(): Tile {
  return {
    key: "prime",
    label: "Prime cost %",
    unit: "percent",
    polarity: "lowerIsBetter",
    figure: { kind: "notYetAvailable", needs: PRIME_NEEDS },
    comparisons: [],
  };
}

export function needsYou(weeks: readonly WeeklyReportWeek[], window: HomeWindow, completeness: DataCompleteness | null): NeedsYouEntry[] {
  const entries: NeedsYouEntry[] = [];
  const several = window.weeks.length > 1;
  for (const week of weeks) {
    if (!window.weeks.includes(week.start)) continue;
    const wastage = week.assessments.total_wastage_percent;
    if (wastage?.outcome !== "ABOVE_LIMIT" && wastage?.outcome !== "OUTSIDE_RANGE") continue;
    const value = rowOf(week, "total_wastage_percent")?.total;
    const limit = rowOf(week, "total_wastage_target_percent")?.total;
    const figures = value != null && limit != null ? `${(value * 100).toFixed(1)}% of sales against a ${(limit * 100).toFixed(1)}% limit` : "Over its limit";
    entries.push({
      id: `wastage-${week.start}`,
      title: "Wastage is over its limit",
      detail: several ? `Week of ${formatDay(week.start, false)}: ${figures}` : figures,
      area: "stock",
    });
  }
  for (const day of completeness?.salesAgreement ?? []) {
    if (!day.conflict || day.date < window.start || day.date > window.end) continue;
    entries.push({
      id: `sales-conflict-${day.date}`,
      title: `Sales sources disagree on ${listDays([day.date], window)}`,
      detail: day.difference === null ? "Lightspeed and Cooking the Books differ" : `Lightspeed and Cooking the Books differ by $${Math.abs(day.difference).toLocaleString("en-AU")}`,
      area: "data",
    });
  }
  return entries;
}

function shareOf(weeks: readonly WeeklyReportWeek[], id: string, dates: readonly string[]): number | null {
  const part = dayValues(weeks, id);
  const net = dayValues(weeks, "net_sales");
  const known = dates.filter(date => (part.get(date) ?? null) !== null && (net.get(date) ?? null) !== null);
  const partTotal = knownTotal(part, known);
  const netTotal = knownTotal(net, known);
  return partTotal === null || !netTotal ? null : (partTotal / netTotal) * 100;
}

async function settle<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch {
    return null;
  }
}

async function bookingsByDay(api: ReportingApi, dates: string[], offset: number): Promise<(ReservationSummary | null)[]> {
  if (!dates.length) return [];
  const shifted = dates.map(date => addDays(date, offset));
  const days = await settle(api.getReservationDays(shifted[0], shifted.at(-1)!));
  const byDate = new Map((days ?? []).map(day => [day.date, day]));
  return shifted.map(date => byDate.get(date) ?? null);
}

function sumOrNull(values: (number | null)[]): number | null {
  return values.some(value => value === null) ? null : values.reduce<number>((a, b) => a + (b ?? 0), 0);
}

export interface HomeBriefingSections {
  window: HomeWindow;
  lastWeekStart: string;
  verdict: Promise<{ tiles: Tile[]; updatedAt: string | null }>;
  lastWeek: Promise<Tile[]>;
  needsYou: Promise<NeedsYouEntry[]>;
  whatMoved: Promise<WhatMoved>;
  restOfWeek: Promise<RestOfWeekModel> | null;
  areas: Promise<AreaFigures>;
}

const REPORT_WEEKS_PER_REQUEST = 13;

interface Reports { weeks: WeeklyReportWeek[]; generatedAt: string | null }

async function reportsFor(api: ReportingApi, mondays: string[]): Promise<Reports | null> {
  const runs: string[][] = [];
  for (const monday of [...new Set(mondays)].sort()) {
    const run = runs.at(-1);
    if (run && run.length < REPORT_WEEKS_PER_REQUEST && addDays(run.at(-1)!, 7) === monday) run.push(monday);
    else runs.push([monday]);
  }
  const reports = await Promise.all(runs.map(run => settle(api.getWeeklyReport(run[0], run.length))));
  if (reports.every(report => report === null)) return null;
  return {
    weeks: reports.flatMap(report => report?.weeks ?? []),
    generatedAt: reports.map(report => report?.generatedAt ?? null).filter(Boolean).sort().at(-1) ?? null,
  };
}

function weeksFrom(reports: Reports | null, mondays: readonly string[]): WeeklyReportWeek[] {
  return (reports?.weeks ?? []).filter(week => mondays.includes(week.start));
}

export function startHomeBriefing(api: ReportingApi, { period, scope, today }: { period: Period; scope: Scope; today: string }): HomeBriefingSections {
  const window = homeWindow(period, today);
  const lastWeekStart = addDays(weekOf(today).start, -7);
  const lastWeekWindow = homeWindow({ grain: "week", start: lastWeekStart }, today);
  const lastYearWeeks = window.weeks.map(monday => addDays(monday, LAST_YEAR));
  const thisWeekEnd = addDays(weekOf(today).start, 6);
  const aheadEnd = window.end < thisWeekEnd ? window.end : thisWeekEnd;
  const bookingDates = datesOf(window.start, window.end);

  const thisYear = reportsFor(api, [...window.weeks, lastWeekStart]);
  const lastYearReports = reportsFor(api, [...lastYearWeeks, addDays(lastWeekStart, LAST_YEAR)]);
  const completeness = settle(api.getDataCompleteness(window.start, window.end));
  const labour = window.cutoff && scope === "both" ? settle(api.getLabourPercent(window.start, window.cutoff)) : Promise.resolve(null);
  const lastWeekLabour = settle(api.getLabourPercent(lastWeekStart, lastWeekWindow.end));
  const bookings = bookingsByDay(api, bookingDates, 0);
  const bookingsLastYear = bookingsByDay(api, bookingDates, LAST_YEAR);
  const stock = window.current ? settle(api.getTopItemStockCover(7)) : Promise.resolve(null);
  const closeFigures = window.cutoff ? settle(api.getPlatformFigures(window.start, window.cutoff)) : Promise.resolve(null);

  const weeks = thisYear.then(reports => weeksFrom(reports, window.weeks));
  const lastYear = lastYearReports.then(reports => weeksFrom(reports, lastYearWeeks));

  const verdict = Promise.all([thisYear, weeks, lastYear, completeness, labour]).then(([reports, weeks, lastYear, completeness, labour]) => ({
    tiles: [
      salesTile({ weeks, lastYear, window, scope, completeness }),
      labourTile({ labour, window, scope, completeness }),
      primeTile(),
    ],
    updatedAt: weeks.length ? reports?.generatedAt ?? null : null,
  }));

  const lastWeek = Promise.all([thisYear, lastYearReports, lastWeekLabour]).then(([reports, lastYearReports, lastWeekLabour]) => [
    { ...salesTile({ weeks: weeksFrom(reports, [lastWeekStart]), lastYear: weeksFrom(lastYearReports, [addDays(lastWeekStart, LAST_YEAR)]), window: lastWeekWindow, scope, completeness: null }), note: undefined },
    { ...labourTile({ labour: lastWeekLabour, window: lastWeekWindow, scope, completeness: null }), note: undefined },
    primeTile(),
  ]);

  const soFar = window.cutoff ? datesOf(window.start, window.cutoff) : [];

  return {
    window,
    lastWeekStart,
    verdict,
    lastWeek,
    needsYou: Promise.all([weeks, completeness]).then(([weeks, completeness]) => needsYou(weeks, window, completeness)),
    whatMoved: thisYear.then(reports => reports ? salesBridge(window, reports.weeks, scope) : { kind: "missing", reason: "Sales couldn't be loaded" }),
    restOfWeek: window.current
      ? Promise.all([bookings, bookingsLastYear, stock]).then(([bookings, bookingsLastYear, stock]) => restOfWeek(bookingDates, today, aheadEnd, bookings, bookingsLastYear, stock))
      : null,
    areas: Promise.all([weeks, lastYear, labour, bookings, bookingsLastYear, closeFigures]).then(([weeks, lastYear, labour, bookings, bookingsLastYear, closeFigures]) => {
      const closes = closeFigures ? closesOf(closeFigures) : [];
      const wastage = wastageHeadline(window, weeks, "both");
      const limit = wastage.comparisons.find(comparison => comparison.kind === "target");
      return {
        foodShare: shareOf(weeks, "food_sales", soFar),
        bevShare: shareOf(weeks, "beverage_sales", soFar),
        foodShareLastYear: shareOf(lastYear, "food_sales", soFar.map(date => addDays(date, LAST_YEAR))),
        fohPercent: labour?.fohPercent != null ? labour.fohPercent * 100 : null,
        bohPercent: labour?.bohPercent != null ? labour.bohPercent * 100 : null,
        wastagePercent: wastage.figure.kind === "value" ? wastage.figure.value : null,
        wastageLimit: limit?.value ?? null,
        bookedCovers: sumOrNull(bookings.map(summary => summary?.bookedCovers ?? null)),
        bookedCoversLastYear: sumOrNull(bookingsLastYear.map(summary => summary?.bookedCovers ?? null)),
        takingsVariance: closes.length ? sumOrNull(closes.map(close => close.variance)) : null,
      };
    }),
  };
}

export async function loadHomeBriefing(api: ReportingApi, args: { period: Period; scope: Scope; today: string }): Promise<HomeBriefingModel> {
  const sections = startHomeBriefing(api, args);
  const [verdict, lastWeekTiles, needsYouEntries, moved, rest, areas] = await Promise.all([
    sections.verdict, sections.lastWeek, sections.needsYou, sections.whatMoved, sections.restOfWeek, sections.areas,
  ]);
  return {
    window: sections.window,
    updatedAt: verdict.updatedAt,
    verdict: verdict.tiles,
    lastWeek: { start: sections.lastWeekStart, tiles: lastWeekTiles },
    needsYou: needsYouEntries,
    whatMoved: moved,
    restOfWeek: rest,
    areas,
  };
}

function restOfWeek(dates: readonly string[], today: string, until: string, bookings: (ReservationSummary | null)[], lastYear: (ReservationSummary | null)[], stock: StockCoverForecast | null): RestOfWeekModel {
  const days = dates
    .map((date, index) => ({ date, booked: bookings[index]?.bookedCovers ?? null, bookedLastYear: lastYear[index]?.bookedCovers ?? null }))
    .filter(day => day.date >= today && day.date <= until);
  const check = stock ? coverCheck(stock) : null;
  return {
    days,
    mayRunOut: check?.short.map(item => item.description) ?? [],
    stockCaveat: check ? coverCaveat(check) : "Stock cover couldn't be loaded, so run-outs weren't checked",
  };
}
