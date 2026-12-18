import type { Comparison } from "@/components/metrics/comparisons";
import type { Figure } from "@/components/metrics/figure";
import { isApiError } from "@/lib/api/errors";
import type {
  Amount,
  DataCompleteness,
  DataPage,
  DeletedSaleDay,
  DeletedSaleRow,
  PaymentRow,
  RecordSort,
  ReportingApi,
  SaleItemMix,
  SaleItemRow,
  TopSeller,
  WeeklyReportWeek,
} from "@/lib/api/types";
import type { WhatMoved } from "@/lib/home/briefing";
import { addDays, dayLabel, periodRange, weekOf, type DateRange, type Period } from "@/lib/url-state/period";
import type { SalesTab, Scope } from "@/lib/url-state/parsers";

export type RecordTab = SalesTab;
export const PAGE_SIZE = 50;
export const MIN_CHART_WEEKS = 8;
const REPORT_CHUNK = 13;
const DAILY_ROWS_UP_TO = 62;
const TOP_SELLERS = 10;
const TREND_DEPTH = 50;

const ROW: Record<Scope, { actual: string; target: string }> = {
  both: { actual: "net_sales", target: "sales_target" },
  food: { actual: "food_sales", target: "food_target" },
  bev: { actual: "beverage_sales", target: "beverage_target" },
};

export const SCOPE_LABEL = { food: "Food sales", bev: "Bev sales", both: "Net sales" } as const;

export type Loaded<T> = { kind: "ok"; value: T } | { kind: "denied" } | { kind: "error" };

export interface SalesWindow extends DateRange {
  cutoff: string | null;
  complete: boolean;
}

export interface Headline {
  label: string;
  unit: "currency" | "percent";
  polarity: "higherIsBetter" | "lowerIsBetter" | "neutral";
  figure: Figure;
  comparisons: Comparison[];
  qualification?: string;
  note?: string;
}

export interface WeekPoint { week: string; actual: number | null; target: number | null; lastYear: number | null }

export interface SalesRow { key: string; label: string; actual: number | null; food: number | null; bev: number | null; target: number | null; lastYear: number | null }

export interface CategoryShare { name: string; amount: number; share: number; lastYearAmount: number | null; lastYearShare: number | null }


export type RecordRows =
  | { tab: "items"; page: number; data: Loaded<DataPage<SaleItemRow>> }
  | { tab: "deleted"; page: number; data: Loaded<DataPage<DeletedSaleRow>> }
  | { tab: "rows" };

export interface TrendSeries { name: string; values: (number | null)[] }

export interface DailyTrend { days: string[]; series: TrendSeries[] }

export interface SaleRecord {
  saleNumber: string;
  items: SaleItemRow[];
  payments: PaymentRow[];
  deleted: DeletedSaleRow | null;
}

export interface SalesModel {
  window: SalesWindow;
  headlines: Headline[];
  chart: Loaded<WeekPoint[]>;
  chartFrom: string;
  bridge: WhatMoved;
  categories: Loaded<CategoryShare[]>;
  topSellers: Loaded<TopSeller[]>;
  sellerTrend: Loaded<DailyTrend>;
  categoryTrend: Loaded<DailyTrend>;
  outOfTarget: { missing: string[]; conflicts: string[] };
  rowGrain: "day" | "week";
  rows: Loaded<SalesRow[]>;
  itemCategories: string[];
  deletedCount: number | null;
  records: RecordRows;
  sale: SaleRecord | null;
}

export function amount(value: Amount): number | null {
  if (value === null || value === "") return null;
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

export function salesWindow(period: Period, today: string): SalesWindow {
  const range = periodRange(period);
  const yesterday = addDays(today, -1);
  const last = range.end < yesterday ? range.end : yesterday;
  return { ...range, cutoff: last >= range.start ? last : null, complete: range.end < today };
}

export function mondaysBetween(from: string, to: string): string[] {
  const mondays: string[] = [];
  for (let monday = weekOf(from).start; monday <= to; monday = addDays(monday, 7)) mondays.push(monday);
  return mondays;
}

export function chartWeeks(window: SalesWindow, today: string): string[] {
  const lastDay = window.end < today ? window.end : today;
  const weeks = mondaysBetween(window.start, lastDay);
  const first = weeks[0] ?? weekOf(lastDay).start;
  const lead = Math.max(0, MIN_CHART_WEEKS - weeks.length);
  return [...Array.from({ length: lead }, (_, index) => addDays(first, (index - lead) * 7)), ...weeks];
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

export function datesOf(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

export function sumDays(values: DayValues, dates: readonly string[], shift = 0): { value: number | null; missing: string[] } {
  const missing = dates.filter(date => (values.get(addDays(date, shift)) ?? null) === null);
  if (missing.length) return { value: null, missing };
  return { value: dates.reduce((total, date) => total + (values.get(addDays(date, shift)) ?? 0), 0), missing };
}

function weekTotal(weeks: readonly WeeklyReportWeek[], start: string, id: string): number | null {
  return rowOf(weeks.find(week => week.start === start), id)?.total ?? null;
}

function wholeWeeks(window: SalesWindow): string[] | null {
  if (!window.complete) return null;
  const weeks = mondaysBetween(window.start, window.end);
  return weeks[0] === window.start && addDays(weeks.at(-1)!, 6) === window.end ? weeks : null;
}

export function sumTargets(weeks: readonly WeeklyReportWeek[], mondays: readonly string[], id: string): number | null {
  const values = mondays.map(monday => weekTotal(weeks, monday, id));
  return values.some(value => value === null) ? null : values.reduce<number>((total, value) => total + (value ?? 0), 0);
}

export function dayList(dates: readonly string[]): string {
  return dates.length > 3 ? `${dates.length} days` : dates.map(dayLabel).join(", ");
}

export function salesHeadline(window: SalesWindow, weeks: readonly WeeklyReportWeek[], lastYear: readonly WeeklyReportWeek[], scope: Scope): Headline {
  const base = { label: SCOPE_LABEL[scope], unit: "currency" as const, polarity: "higherIsBetter" as const, comparisons: [] };
  if (!window.cutoff) return { ...base, figure: { kind: "missing", reason: "No trading day has finished yet" } };
  if (!weeks.length) return { ...base, figure: { kind: "missing", reason: "Sales couldn't be loaded" } };
  const dates = datesOf(window.start, window.cutoff);
  const values = dayValues(weeks, ROW[scope].actual);
  const known = dates.filter(date => (values.get(date) ?? null) !== null);
  if (!known.length) return { ...base, figure: { kind: "missing", reason: "No sales recorded" } };
  const actual = known.reduce((total, date) => total + (values.get(date) ?? 0), 0);
  const missing = dates.filter(date => !known.includes(date));
  const ly = missing.length ? { value: null } : sumDays(dayValues(lastYear, ROW[scope].actual), dates, -364);
  const mondays = wholeWeeks(window);
  const target = mondays && !missing.length ? sumTargets(weeks, mondays, ROW[scope].target) : null;
  return {
    ...base,
    figure: { kind: "value", value: actual, note: missing.length ? { kind: "partial", text: `Sales: ${dayList(missing)} missing` } : undefined },
    comparisons: [
      ...(target === null ? [] : [{ kind: "target" as const, value: target }]),
      ...(ly.value === null ? [] : [{ kind: "lastYear" as const, value: ly.value }]),
    ],
    note: !mondays ? "Target covers whole, finished weeks only" : missing.length ? "Target needs every day's sales" : undefined,
  };
}

export function mixHeadline(window: SalesWindow, weeks: readonly WeeklyReportWeek[], lastYear: readonly WeeklyReportWeek[], scope: Scope): Headline {
  const part = scope === "bev" ? "beverage_sales" : "food_sales";
  const base = { label: scope === "bev" ? "Bev share of sales" : "Food share of sales", unit: "percent" as const, polarity: "neutral" as const, comparisons: [] };
  if (!window.cutoff || !weeks.length) return { ...base, figure: { kind: "missing", reason: window.cutoff ? "Sales couldn't be loaded" : "No trading day has finished yet" } };
  const dates = datesOf(window.start, window.cutoff);
  const pieces = dayValues(weeks, part), net = dayValues(weeks, "net_sales");
  const known = dates.filter(date => (pieces.get(date) ?? null) !== null && (net.get(date) ?? null) !== null);
  const share = (source: readonly WeeklyReportWeek[], shift: number) => {
    const piece = sumDays(dayValues(source, part), known, shift).value;
    const total = sumDays(dayValues(source, "net_sales"), known, shift).value;
    return piece === null || !total ? null : (piece / total) * 100;
  };
  if (!known.length) return { ...base, figure: { kind: "missing", reason: "No day has Food, Bev and net sales" } };
  const now = share(weeks, 0);
  if (now === null) return { ...base, figure: { kind: "missing", reason: "No sales recorded" } };
  const before = share(lastYear, -364);
  const gaps = dates.filter(date => !known.includes(date));
  return {
    ...base,
    figure: { kind: "value", value: now, note: gaps.length ? { kind: "partial", text: `Without ${dayList(gaps)}` } : undefined },
    comparisons: before === null ? [] : [{ kind: "lastYear", value: before }],
  };
}

export function deletedHeadline(window: SalesWindow, days: Loaded<DeletedSaleDay[]>, lastYear: Loaded<DeletedSaleDay[]>, scope: Scope): Headline {
  const base = { label: "Deleted orders", unit: "currency" as const, polarity: "lowerIsBetter" as const, comparisons: [], qualification: "incl. GST" };
  if (scope !== "both") return { ...base, figure: { kind: "missing", reason: "Deleted orders aren't split by Food and Bev" } };
  if (!window.cutoff) return { ...base, figure: { kind: "missing", reason: "No trading day has finished yet" } };
  if (days.kind === "denied") return { ...base, figure: { kind: "missing", reason: "You don't have access to deleted orders" } };
  if (days.kind === "error") return { ...base, figure: { kind: "missing", reason: "Deleted orders couldn't be loaded" } };
  const total = (list: DeletedSaleDay[]) => {
    const values = list.map(day => amount(day.totalIncTax));
    return values.some(value => value === null) ? null : values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  };
  const value = total(days.value);
  const before = lastYear.kind === "ok" ? total(lastYear.value) : null;
  const count = days.value.reduce((sum, day) => sum + day.count, 0);
  if (value === null) return { ...base, figure: { kind: "missing", reason: "Some deleted orders have no amount" } };
  return {
    ...base,
    figure: { kind: "value", value },
    comparisons: before === null ? [] : [{ kind: "lastYear", value: before }],
    note: `${count} ${count === 1 ? "order" : "orders"}`,
  };
}

export function weekPoints(mondays: readonly string[], weeks: readonly WeeklyReportWeek[], lastYear: readonly WeeklyReportWeek[], scope: Scope, today: string): WeekPoint[] {
  return mondays.map(monday => {
    const finished = addDays(monday, 6) < today;
    const dates = datesOf(monday, addDays(monday, 6));
    return {
      week: monday,
      actual: finished ? sumDays(dayValues(weeks, ROW[scope].actual), dates).value : null,
      target: weekTotal(weeks, monday, ROW[scope].target),
      lastYear: sumDays(dayValues(lastYear, ROW[scope].actual), dates, -364).value,
    };
  });
}

export function salesBridge(window: SalesWindow, weeks: readonly WeeklyReportWeek[], scope: Scope): WhatMoved {
  const mondays = wholeWeeks(window);
  if (!mondays) {
    return {
      kind: "notYetAvailable",
      needs: window.complete
        ? "Needs the target split by day, so a period that starts or ends mid-week can be judged like-for-like"
        : "Needs the target split by day, so a period still under way can be judged like-for-like",
    };
  }
  const dates = datesOf(window.start, window.end);
  const total = (id: string) => sumDays(dayValues(weeks, id), dates);
  const actual = total(ROW[scope].actual);
  const target = sumTargets(weeks, mondays, ROW[scope].target);
  if (target === null) return { kind: "missing", reason: "No target set for every week in this period" };
  if (actual.value === null) return { kind: "missing", reason: `Sales: ${dayList(actual.missing)} missing, so the gap to target can't be explained yet` };
  if (scope !== "both") return { kind: "bridge", target, actual: actual.value, steps: [{ label: scope === "food" ? "Food" : "Bev", value: actual.value - target }] };
  const food = total("food_sales").value;
  const bev = total("beverage_sales").value;
  const foodTarget = sumTargets(weeks, mondays, "food_target");
  const bevTarget = sumTargets(weeks, mondays, "beverage_target");
  if (food === null || bev === null || foodTarget === null || bevTarget === null) {
    return { kind: "bridge", target, actual: actual.value, steps: [{ label: "Sales", value: actual.value - target }] };
  }
  const other = (actual.value - food - bev) - (target - foodTarget - bevTarget);
  return {
    kind: "bridge",
    target,
    actual: actual.value,
    steps: [
      { label: "Food", value: food - foodTarget },
      { label: "Bev", value: bev - bevTarget },
      ...(Math.abs(other) >= 1 ? [{ label: "Other", value: other }] : []),
    ],
  };
}

export function categoryShares(now: readonly SaleItemMix[], before: readonly SaleItemMix[] | null): CategoryShare[] {
  const totals = (mix: readonly SaleItemMix[]) => {
    const map = new Map<string, number>();
    for (const row of mix) {
      const value = amount(row.amount);
      if (value !== null) map.set(row.categoryName, (map.get(row.categoryName) ?? 0) + value);
    }
    return map;
  };
  const current = totals(now);
  const previous = before ? totals(before) : null;
  const sum = [...current.values()].reduce((a, b) => a + b, 0);
  const previousSum = previous ? [...previous.values()].reduce((a, b) => a + b, 0) : 0;
  if (!sum) return [];
  return [...current]
    .map(([name, value]) => ({
      name,
      amount: value,
      share: (value / sum) * 100,
      lastYearAmount: previous ? previous.get(name) ?? null : null,
      lastYearShare: previous && previousSum ? ((previous.get(name) ?? 0) / previousSum) * 100 : null,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export const TREND_LINES = 4;
const TREND_DAYS = 7;

export function trendDays(window: SalesWindow): string[] {
  if (!window.cutoff) return [];
  return Array.from({ length: TREND_DAYS }, (_, index) => addDays(window.cutoff!, index - TREND_DAYS + 1));
}

export function sellerTrend(days: readonly string[], top: readonly TopSeller[], daily: readonly TopSeller[][]): DailyTrend {
  return {
    days: [...days],
    series: top.slice(0, TREND_LINES).map(item => ({
      name: item.name,
      values: daily.map(list => {
        const match = list.find(entry => entry.name === item.name);
        return match ? amount(match.quantitySold) : null;
      }),
    })),
  };
}

export function categoryTrend(days: readonly string[], top: readonly CategoryShare[], mix: readonly SaleItemMix[]): DailyTrend {
  return {
    days: [...days],
    series: top.slice(0, TREND_LINES).map(category => ({
      name: category.name,
      values: days.map(day => {
        const rows = mix.filter(row => row.tradingDate === day && row.categoryName === category.name);
        const values = rows.map(row => amount(row.amount));
        return !rows.length || values.some(value => value === null) ? null : values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
      }),
    })),
  };
}

export function salesRows(window: SalesWindow, weeks: readonly WeeklyReportWeek[], lastYear: readonly WeeklyReportWeek[], scope: Scope): { grain: "day" | "week"; rows: SalesRow[] } {
  if (!window.cutoff) return { grain: "day", rows: [] };
  const dates = datesOf(window.start, window.cutoff);
  const pick = (id: string) => dayValues(weeks, id);
  const actual = pick(ROW[scope].actual), food = pick("food_sales"), bev = pick("beverage_sales");
  const before = dayValues(lastYear, ROW[scope].actual);
  if (dates.length <= DAILY_ROWS_UP_TO) {
    return {
      grain: "day",
      rows: dates.map(date => ({
        key: date, label: date,
        actual: actual.get(date) ?? null, food: food.get(date) ?? null, bev: bev.get(date) ?? null,
        target: null, lastYear: before.get(addDays(date, -364)) ?? null,
      })),
    };
  }
  return {
    grain: "week",
    rows: mondaysBetween(window.start, window.cutoff).map(monday => {
      const inWeek = dates.filter(date => date >= monday && date <= addDays(monday, 6));
      const whole = inWeek.length === 7;
      return {
        key: monday, label: monday,
        actual: sumDays(actual, inWeek).value, food: sumDays(food, inWeek).value, bev: sumDays(bev, inWeek).value,
        target: whole ? weekTotal(weeks, monday, ROW[scope].target) : null,
        lastYear: sumDays(before, inWeek, -364).value,
      };
    }),
  };
}

export async function load<T>(promise: Promise<T>): Promise<Loaded<T>> {
  try {
    return { kind: "ok", value: await promise };
  } catch (error) {
    if (isApiError(error) && error.status === 403) return { kind: "denied" };
    return { kind: "error" };
  }
}

export async function reportWeeks(api: ReportingApi, mondays: readonly string[]): Promise<Loaded<WeeklyReportWeek[]>> {
  const chunks: string[][] = [];
  for (let index = 0; index < mondays.length; index += REPORT_CHUNK) chunks.push(mondays.slice(index, index + REPORT_CHUNK));
  const results = await Promise.all(chunks.map(chunk => load(api.getWeeklyReport(chunk[0], chunk.length))));
  const failed = results.find(result => result.kind !== "ok");
  if (failed) return failed.kind === "denied" ? { kind: "denied" } : { kind: "error" };
  return { kind: "ok", value: results.flatMap(result => result.kind === "ok" ? result.value.weeks : []) };
}

export function map<T, U>(loaded: Loaded<T>, fn: (value: T) => U): Loaded<U> {
  return loaded.kind === "ok" ? { kind: "ok", value: fn(loaded.value) } : loaded;
}

function lastYearRange(range: DateRange): DateRange {
  return { start: addDays(range.start, -364), end: addDays(range.end, -364) };
}

function conflictDays(completeness: Loaded<DataCompleteness>, window: SalesWindow): string[] {
  if (completeness.kind !== "ok" || !window.cutoff) return [];
  return completeness.value.salesAgreement.filter(day => day.conflict && day.date >= window.start && day.date <= window.cutoff!).map(day => day.date);
}

export function itemCategories(mix: readonly SaleItemMix[]): string[] {
  return [...new Set(mix.map(row => row.categoryName))].sort((a, b) => a.localeCompare(b, "en-AU"));
}

interface RecordQuery { search: string | null; category: string | null; sort?: RecordSort }

async function loadRecords(api: ReportingApi, window: SalesWindow, tab: RecordTab, page: number, { search, category, sort }: RecordQuery): Promise<RecordRows> {
  if (tab === "rows" || !window.cutoff) return { tab: "rows" };
  const filter = { from: window.start, to: window.cutoff, ...(search?.trim() ? { saleNumber: search.trim() } : {}) };
  const index = Math.max(0, page - 1);
  if (tab === "items") return { tab, page, data: await load(api.listSaleItems({ ...filter, ...(category ? { category } : {}) }, index, PAGE_SIZE, sort)) };
  return { tab, page, data: await load(api.listDeletedSales(filter, index, PAGE_SIZE, sort)) };
}

async function loadSale(api: ReportingApi, window: SalesWindow, saleNumber: string | null): Promise<SaleRecord | null> {
  if (!saleNumber || !window.cutoff) return null;
  const filter = { from: window.start, to: window.cutoff, saleNumber };
  const [items, payments, deleted] = await Promise.all([
    load(api.listSaleItems(filter, 0, PAGE_SIZE)),
    load(api.listPayments(filter, 0, PAGE_SIZE)),
    load(api.listDeletedSales(filter, 0, 1)),
  ]);
  return {
    saleNumber,
    items: items.kind === "ok" ? items.value.items : [],
    payments: payments.kind === "ok" ? payments.value.items : [],
    deleted: deleted.kind === "ok" ? deleted.value.items[0] ?? null : null,
  };
}

export async function loadSales(api: ReportingApi, { period, scope, today, tab, page, sale, search = null, category = null, sort }: {
  period: Period; scope: Scope; today: string; tab: RecordTab; page: number; sale: string | null; search?: string | null;
  category?: string | null; sort?: RecordSort;
}): Promise<SalesModel> {
  const window = salesWindow(period, today);
  const mondays = chartWeeks(window, today);
  const range = window.cutoff ? { start: window.start, end: window.cutoff } : null;
  const ly = range ? lastYearRange(range) : null;
  const days = trendDays(window);
  const [weeksLoaded, lastYearLoaded, completeness, mix, mixBefore, sellers, deleted, deletedBefore, records, saleRecord, dailySellers, weekMix] = await Promise.all([
    reportWeeks(api, mondays),
    reportWeeks(api, mondays.map(monday => addDays(monday, -364))),
    range ? load(api.getDataCompleteness(range.start, range.end)) : Promise.resolve<Loaded<DataCompleteness>>({ kind: "error" }),
    range ? load(api.getSaleItemMix(range.start, range.end)) : Promise.resolve<Loaded<SaleItemMix[]>>({ kind: "ok", value: [] }),
    ly ? load(api.getSaleItemMix(ly.start, ly.end)) : Promise.resolve<Loaded<SaleItemMix[]>>({ kind: "ok", value: [] }),
    range ? load(api.getTopSellers(range.start, range.end, TOP_SELLERS)) : Promise.resolve(null),
    range ? load(api.getDeletedSaleTotals(range.start, range.end)) : Promise.resolve<Loaded<DeletedSaleDay[]>>({ kind: "ok", value: [] }),
    ly ? load(api.getDeletedSaleTotals(ly.start, ly.end)) : Promise.resolve<Loaded<DeletedSaleDay[]>>({ kind: "ok", value: [] }),
    loadRecords(api, window, tab, page, { search, category, sort }),
    loadSale(api, window, sale),
    Promise.all(days.map(day => load(api.getTopSellers(day, day, TREND_DEPTH)))),
    days.length ? load(api.getSaleItemMix(days[0], days.at(-1)!)) : Promise.resolve<Loaded<SaleItemMix[]>>({ kind: "ok", value: [] }),
  ]);
  const categories = map(mix, value => categoryShares(value, mixBefore.kind === "ok" ? mixBefore.value : null));
  const failedDay = dailySellers.find(result => result.kind !== "ok");
  const weeks = weeksLoaded.kind === "ok" ? weeksLoaded.value : [];
  const lastYear = lastYearLoaded.kind === "ok" ? lastYearLoaded.value : [];
  const rows = salesRows(window, weeks, lastYear, scope);
  const salesValues = dayValues(weeks, "net_sales");
  return {
    window,
    headlines: [
      salesHeadline(window, weeks, lastYear, scope),
      mixHeadline(window, weeks, lastYear, scope),
      deletedHeadline(window, deleted, deletedBefore, scope),
    ],
    chart: map(weeksLoaded, () => weekPoints(mondays, weeks, lastYear, scope, today)),
    chartFrom: mondays[0],
    bridge: weeksLoaded.kind === "ok" ? salesBridge(window, weeks, scope) : { kind: "missing", reason: "Sales couldn't be loaded" },
    categories,
    topSellers: sellers ? map(sellers, value => value.items) : { kind: "ok", value: [] },
    sellerTrend: failedDay ? (failedDay.kind === "denied" ? { kind: "denied" } : { kind: "error" })
      : sellers ? map(sellers, value => sellerTrend(days, value.items, dailySellers.map(result => result.kind === "ok" ? result.value.items : [])))
      : { kind: "ok", value: { days, series: [] } },
    categoryTrend: weekMix.kind !== "ok" ? weekMix
      : map(categories, value => categoryTrend(days, value, weekMix.value)),
    outOfTarget: {
      missing: window.cutoff && weeksLoaded.kind === "ok" ? datesOf(window.start, window.cutoff).filter(date => (salesValues.get(date) ?? null) === null) : [],
      conflicts: conflictDays(completeness, window),
    },
    rowGrain: rows.grain,
    rows: map(weeksLoaded, () => rows.rows),
    itemCategories: mix.kind === "ok" ? itemCategories(mix.value) : [],
    deletedCount: deleted.kind === "ok" ? deleted.value.reduce((sum, day) => sum + day.count, 0) : null,
    records,
    sale: saleRecord,
  };
}
