import { closesOf } from "@/lib/cash/cash";
import type { Comparison } from "@/components/metrics/comparisons";
import type { Polarity } from "@/components/metrics/delta";
import type { Figure } from "@/components/metrics/figure";
import type {
  DataCompleteness,
  LabourSummary,
  ReportingApi,
  ReservationSummary,
  StockCoverForecast,
  WeeklyReportWeek,
} from "@/lib/api/types";
import type { Unit } from "@/lib/format";
import { LABOUR_PERCENT_NEEDS, LABOUR_SCOPE } from "@/lib/labour/labour";
import { coverCaveat, coverCheck } from "@/lib/stock/cover";
import { addDays, weekOf, type Period } from "@/lib/url-state/period";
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

export interface WeekWindow {
  start: string;
  end: string;
  cutoff: string | null;
  complete: boolean;
  current: boolean;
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
  window: WeekWindow | null;
  updatedAt: string | null;
  verdict: Tile[];
  lastWeek: { start: string; tiles: Tile[] };
  needsYou: NeedsYouEntry[];
  whatMoved: WhatMoved;
  restOfWeek: RestOfWeekModel | null;
  areas: AreaFigures;
}

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SALES_ROW: Record<Scope, { actual: string; target: string }> = {
  both: { actual: "net_sales", target: "sales_target" },
  food: { actual: "food_sales", target: "food_target" },
  bev: { actual: "beverage_sales", target: "beverage_target" },
};
const PRIME_NEEDS = "Needs stock valuation from Cooking the Books";

export function weekWindow(period: Period, today: string): WeekWindow | null {
  if (period.grain !== "week") return null;
  const start = period.start;
  const end = addDays(start, 6);
  const complete = end < today;
  const yesterday = addDays(today, -1);
  const cutoff = complete ? end : yesterday >= start ? yesterday : null;
  return { start, end, cutoff, complete, current: !complete && start <= today };
}

function dayName(iso: string): string {
  return DAY_NAMES[(new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7];
}

function listDays(dates: string[]): string {
  const names = dates.map(dayName);
  return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

function rowOf(week: WeeklyReportWeek | undefined, id: string) {
  return week?.rows.find(row => row.id === id);
}

export function sumToDate(week: WeeklyReportWeek | undefined, id: string, days: number, skip: number[] = []): { value: number | null; missing: string[]; missingIndexes: number[] } {
  const row = rowOf(week, id);
  if (!week || !row || days <= 0) return { value: null, missing: [], missingIndexes: [] };
  const slice = row.days.slice(0, days).map((value, index) => (skip.includes(index) ? 0 : value));
  const missingIndexes = slice.flatMap((value, index) => (value === null ? [index] : []));
  const known = slice.filter((value, index): value is number => value !== null && !skip.includes(index));
  return { value: known.length ? known.reduce((a, b) => a + b, 0) : null, missing: missingIndexes.map(index => week.dates[index]), missingIndexes };
}

function daysInWindow(window: WeekWindow): number {
  if (!window.cutoff) return 0;
  return Math.round((Date.parse(window.cutoff) - Date.parse(window.start)) / 86_400_000) + 1;
}

function salesTile({ week, lastYear, window, scope, completeness }: {
  week: WeeklyReportWeek | undefined;
  lastYear: WeeklyReportWeek | undefined;
  window: WeekWindow;
  scope: Scope;
  completeness: DataCompleteness | null;
}): Tile {
  const ids = SALES_ROW[scope];
  const base = { key: "sales" as const, label: "Net sales", unit: "currency" as const, polarity: "higherIsBetter" as const };
  if (!week) return { ...base, figure: { kind: "missing", reason: "Sales couldn't be loaded" }, comparisons: [] };
  const days = daysInWindow(window);
  if (days === 0) return { ...base, figure: { kind: "missing", reason: "No trading day has finished yet" }, comparisons: [] };
  const actual = sumToDate(week, ids.actual, days);
  if (actual.value === null) return { ...base, figure: { kind: "missing", reason: "No sales recorded" }, comparisons: [] };
  const ly = sumToDate(lastYear, ids.actual, days, actual.missingIndexes);
  const target = window.complete && !actual.missing.length ? rowOf(week, ids.target)?.total ?? null : null;
  const conflicts = (completeness?.salesAgreement ?? [])
    .filter(day => day.conflict && day.date >= window.start && day.date <= (window.cutoff ?? window.start));
  const note = actual.missing.length
    ? { kind: "partial" as const, text: `Sales: ${listDays(actual.missing)} missing` }
    : conflicts.length ? { kind: "conflict" as const, text: `Sources disagree on ${listDays(conflicts.map(day => day.date))}` } : undefined;
  return {
    ...base,
    figure: { kind: "value", value: actual.value, note },
    comparisons: [
      ...(target === null ? [] : [{ kind: "target" as const, value: target }]),
      ...(ly.value === null || ly.missing.length ? [] : [{ kind: "lastYear" as const, value: ly.value }]),
    ],
    note: !window.complete
      ? { text: "Target to date needs the target split by day" }
      : actual.missing.length ? { text: "Target needs every day's sales" } : undefined,
  };
}

function missingSourceDays(completeness: DataCompleteness | null, source: string, from: string, to: string): string[] {
  return (completeness?.days ?? [])
    .filter(day => day.source === source && day.date >= from && day.date <= to && (day.status === "MISSING" || day.status === "FAILED"))
    .map(day => day.date);
}

function labourTile({ labour, window, scope, completeness }: {
  labour: LabourSummary | null;
  window: WeekWindow;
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
  if (labour?.labourPercent != null) return { ...base, figure: { kind: "value", value: labour.labourPercent * 100 } };
  if (labour && labour.labourPercent === undefined) return { ...base, figure: { kind: "notYetAvailable", needs: LABOUR_PERCENT_NEEDS } };
  const gaps = missingSourceDays(completeness, "TANDA", window.start, window.cutoff);
  const reason = gaps.length ? `Wages: ${listDays(gaps)} missing` : labour ? "No wages recorded" : "Wages couldn't be loaded";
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

export function needsYou(week: WeeklyReportWeek | undefined, window: WeekWindow, completeness: DataCompleteness | null): NeedsYouEntry[] {
  const entries: NeedsYouEntry[] = [];
  const wastage = week?.assessments.total_wastage_percent;
  if (wastage?.outcome === "ABOVE_LIMIT" || wastage?.outcome === "OUTSIDE_RANGE") {
    const value = rowOf(week, "total_wastage_percent")?.total;
    const limit = rowOf(week, "total_wastage_target_percent")?.total;
    entries.push({
      id: `wastage-${window.start}`,
      title: "Wastage is over its limit",
      detail: value != null && limit != null ? `${(value * 100).toFixed(1)}% of sales against a ${(limit * 100).toFixed(1)}% limit` : "Over its limit",
      area: "stock",
    });
  }
  for (const day of completeness?.salesAgreement ?? []) {
    if (!day.conflict || day.date < window.start || day.date > window.end) continue;
    entries.push({
      id: `sales-conflict-${day.date}`,
      title: `Sales sources disagree on ${dayName(day.date)}`,
      detail: day.difference === null ? "Lightspeed and Cooking the Books differ" : `Lightspeed and Cooking the Books differ by $${Math.abs(day.difference).toLocaleString("en-AU")}`,
      area: "data",
    });
  }
  return entries;
}

export function whatMoved(week: WeeklyReportWeek | undefined, window: WeekWindow, scope: Scope): WhatMoved {
  if (!window.complete) return { kind: "notYetAvailable", needs: "Needs the target split by day, so an unfinished week can be judged like-for-like" };
  const total = (id: string) => rowOf(week, id)?.total ?? null;
  const ids = SALES_ROW[scope];
  const target = total(ids.target);
  const actual = total(ids.actual);
  if (target === null || actual === null) return { kind: "missing", reason: target === null ? "No target set for this week" : "No sales recorded" };
  const gaps = sumToDate(week, ids.actual, 7).missing;
  if (gaps.length) return { kind: "missing", reason: `Sales: ${listDays(gaps)} missing, so the gap to target can't be explained yet` };
  if (scope !== "both") return { kind: "bridge", target, actual, steps: [{ label: scope === "food" ? "Food" : "Bev", value: actual - target }] };
  const food = total("food_sales"), bev = total("beverage_sales"), foodTarget = total("food_target"), bevTarget = total("beverage_target");
  if (food === null || bev === null || foodTarget === null || bevTarget === null) {
    return { kind: "bridge", target, actual, steps: [{ label: "Sales", value: actual - target }] };
  }
  const other = (actual - food - bev) - (target - foodTarget - bevTarget);
  return {
    kind: "bridge",
    target,
    actual,
    steps: [
      { label: "Food", value: food - foodTarget },
      { label: "Bev", value: bev - bevTarget },
      ...(Math.abs(other) >= 1 ? [{ label: "Other", value: other }] : []),
    ],
  };
}

function shareOf(week: WeeklyReportWeek | undefined, id: string, days: number): number | null {
  const part = sumToDate(week, id, days).value;
  const net = sumToDate(week, "net_sales", days).value;
  return part === null || !net ? null : (part / net) * 100;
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
  window: WeekWindow | null;
  lastWeekStart: string;
  verdict: Promise<{ tiles: Tile[]; updatedAt: string | null }>;
  lastWeek: Promise<Tile[]>;
  needsYou: Promise<NeedsYouEntry[]>;
  whatMoved: Promise<WhatMoved>;
  restOfWeek: Promise<RestOfWeekModel> | null;
  areas: Promise<AreaFigures>;
}

const REPORT_WEEKS_PER_REQUEST = 13;
const ONE_WEEK_ONLY = "Home shows one week at a time for now";

async function reportsByWeek(api: ReportingApi, mondays: string[]): Promise<Map<string, { week: WeeklyReportWeek; generatedAt: string }>> {
  const runs: string[][] = [];
  for (const monday of [...new Set(mondays)].sort()) {
    const run = runs.at(-1);
    if (run && run.length < REPORT_WEEKS_PER_REQUEST && addDays(run.at(-1)!, 7) === monday) run.push(monday);
    else runs.push([monday]);
  }
  const reports = await Promise.all(runs.map(run => settle(api.getWeeklyReport(run[0], run.length))));
  return new Map(reports.flatMap(report => (report?.weeks ?? []).map(week => [week.start, { week, generatedAt: report!.generatedAt }] as const)));
}

export function startHomeBriefing(api: ReportingApi, { period, scope, today }: { period: Period; scope: Scope; today: string }): HomeBriefingSections {
  const window = weekWindow(period, today);
  const lastWeekStart = addDays(weekOf(today).start, -7);
  const lastWeekWindow = weekWindow({ grain: "week", start: lastWeekStart }, today)!;
  const bookingDates = window ? Array.from({ length: 7 }, (_, day) => addDays(window.start, day)) : [];
  const shownWeeks = window ? [window.start, lastWeekStart] : [lastWeekStart];

  const thisYear = reportsByWeek(api, shownWeeks);
  const lastYearReports = reportsByWeek(api, shownWeeks.map(monday => addDays(monday, -364)));
  const completeness = settle(api.getDataCompleteness(window?.start ?? lastWeekStart, window?.end ?? lastWeekWindow.end));
  const labour = window?.cutoff && scope === "both" ? settle(api.getLabourSummary(window.start, window.cutoff)) : Promise.resolve(null);
  const lastWeekLabour = settle(api.getLabourSummary(lastWeekStart, lastWeekWindow.end));
  const bookings = bookingsByDay(api, bookingDates, 0);
  const bookingsLastYear = bookingsByDay(api, bookingDates, -364);
  const stock = window?.current ? settle(api.getTopItemStockCover(7)) : Promise.resolve(null);
  const closeFigures = window?.cutoff ? settle(api.getPlatformFigures(window.start, window.cutoff)) : Promise.resolve(null);

  const week = thisYear.then(byWeek => (window ? byWeek.get(window.start)?.week : undefined));
  const lastYear = lastYearReports.then(byWeek => (window ? byWeek.get(addDays(window.start, -364))?.week : undefined));

  const verdict = Promise.all([thisYear, lastYear, completeness, labour]).then(([byWeek, lastYear, completeness, labour]) => {
    const week = window ? byWeek.get(window.start)?.week : undefined;
    const tiles: Tile[] = window
      ? [
          salesTile({ week, lastYear, window, scope, completeness }),
          labourTile({ labour, window, scope, completeness }),
          primeTile(),
        ]
      : [
          { key: "sales", label: "Net sales", unit: "currency", polarity: "higherIsBetter", figure: { kind: "missing", reason: ONE_WEEK_ONLY }, comparisons: [] },
          { key: "labour", label: "Labour %", unit: "percent", polarity: "lowerIsBetter", figure: { kind: "missing", reason: ONE_WEEK_ONLY }, comparisons: [] },
          primeTile(),
        ];
    return { tiles, updatedAt: window ? byWeek.get(window.start)?.generatedAt ?? null : null };
  });

  const lastWeek = Promise.all([thisYear, lastYearReports, lastWeekLabour]).then(([byWeek, lastYearByWeek, lastWeekLabour]) => [
    { ...salesTile({ week: byWeek.get(lastWeekStart)?.week, lastYear: lastYearByWeek.get(addDays(lastWeekStart, -364))?.week, window: lastWeekWindow, scope, completeness: null }), note: undefined },
    { ...labourTile({ labour: lastWeekLabour, window: lastWeekWindow, scope, completeness: null }), note: undefined },
    primeTile(),
  ]);

  const days = window ? daysInWindow(window) : 0;
  const shareDays = window?.complete ? 7 : days;

  return {
    window,
    lastWeekStart,
    verdict,
    lastWeek,
    needsYou: window ? Promise.all([week, completeness]).then(([week, completeness]) => needsYou(week, window, completeness)) : Promise.resolve([]),
    whatMoved: window ? week.then(week => whatMoved(week, window, scope)) : Promise.resolve({ kind: "missing", reason: ONE_WEEK_ONLY }),
    restOfWeek: window?.current
      ? Promise.all([bookings, bookingsLastYear, stock]).then(([bookings, bookingsLastYear, stock]) => restOfWeek(window, today, bookings, bookingsLastYear, stock))
      : null,
    areas: Promise.all([week, lastYear, labour, bookings, bookingsLastYear, closeFigures]).then(([week, lastYear, labour, bookings, bookingsLastYear, closeFigures]) => {
      const closes = closeFigures ? closesOf(closeFigures) : [];
      return {
        foodShare: shareOf(week, "food_sales", shareDays),
        bevShare: shareOf(week, "beverage_sales", shareDays),
        foodShareLastYear: shareOf(lastYear, "food_sales", shareDays),
        fohPercent: labour?.fohLabourCostPercent != null ? labour.fohLabourCostPercent * 100 : null,
        bohPercent: labour?.bohLabourCostPercent != null ? labour.bohLabourCostPercent * 100 : null,
        wastagePercent: rowOf(week, "total_wastage_percent")?.total != null ? rowOf(week, "total_wastage_percent")!.total! * 100 : null,
        wastageLimit: rowOf(week, "total_wastage_target_percent")?.total != null ? rowOf(week, "total_wastage_target_percent")!.total! * 100 : null,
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

function restOfWeek(window: WeekWindow, today: string, bookings: (ReservationSummary | null)[], lastYear: (ReservationSummary | null)[], stock: StockCoverForecast | null): RestOfWeekModel {
  const days = Array.from({ length: 7 }, (_, index) => addDays(window.start, index))
    .map((date, index) => ({ date, booked: bookings[index]?.bookedCovers ?? null, bookedLastYear: lastYear[index]?.bookedCovers ?? null }))
    .filter(day => day.date >= today);
  const check = stock ? coverCheck(stock) : null;
  return {
    days,
    mayRunOut: check?.short.map(item => item.description) ?? [],
    stockCaveat: check ? coverCaveat(check) : "Stock cover couldn't be loaded, so run-outs weren't checked",
  };
}
