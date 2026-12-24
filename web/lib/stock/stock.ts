import type { Figure } from "@/components/metrics/figure";
import type {
  ActualCogs,
  CogsWeek,
  DataPage,
  InvoiceDetail,
  InvoiceIngestFlag,
  InvoiceSummary,
  RecipeComposition,
  RecipeCosting,
  RecipeDetails,
  ReportingApi,
  StockCoverForecast,
  StocktakeHeader,
  StocktakeLine,
  StockVariance,
  WastageLine,
  WeeklyReportWeek,
} from "@/lib/api/types";
import { chartWeeks, datesOf, dayList, load, map, mondaysBetween, reportWeeks, salesWindow, type Loaded, type SalesWindow } from "@/lib/sales/sales";
import { coverCheck, type CoverCheck } from "@/lib/stock/cover";
import { addDays, formatDay, weekOf, type Period } from "@/lib/url-state/period";
import type { DocumentListState } from "@/components/tables/document-list";
import { loadInvoicePdfs } from "./invoice-documents";
import { varianceRange } from "./variance";
import { stockNotices, type StockNotices } from "./notices";
import type { Scope, StockTab, StocktakeChangeFilter } from "@/lib/url-state/parsers";
import { flaggedInvoices, type FlaggedInvoice } from "./invoice-flags";

export const STOCK_SCOPE = "Stock isn't split by Food and Bev yet";
export const INVOICE_PAGE_SIZE = 25;
export const COVER_DAYS = 7;
const DAILY_ROWS_UP_TO = 62;
const STOCKTAKE_WEEKS = 12;
const COUNTED_WEEK_LOOKBACK = 8;

function cogsTotalNote(total: number, weeks: number, scope: Scope): string {
  return `${Math.round(total).toLocaleString("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 })} COGS over ${weeks === 1 ? "1 week" : `${weeks} weeks`}${scope === "food" ? "; kitchen stock isn't counted" : ""}`;
}

export interface StockHeadline {
  label: string;
  unit: "currency" | "percent";
  polarity: "lowerIsBetter" | "neutral";
  figure: Figure;
  comparisons: { kind: "target"; value: number }[];
  qualification?: string;
  note?: string;
}

export interface WastageWeek { week: string; percent: number | null; limit: number | null }

export interface StockRow { key: string; wastage: number | null; sales: number | null; percent: number | null; limit: number | null; overLimit: boolean }

export interface Ranked { name: string; value: number; lines: number; uncosted: number }

export interface WastageRecord { id: number; date: string; lines: WastageLine[]; value: number | null; known: number; uncosted: number; reasons: string[] }

export interface CountedStocktake extends StocktakeHeader { complete: boolean; change: number | null }

export interface ItemChange { key: string; name: string; unit: string | null; before: number | null; now: number | null; valueChange: number | null; status: "changed" | "same" | "new" | "gone" | "unit" }

export type WastageGroupKind = "item" | "reason";

export interface WastageGroup { kind: WastageGroupKind; name: string; lines: WastageLine[]; value: number | null; uncosted: number; quantities: { unit: string | null; quantity: number }[]; previous: Loaded<number | null> }

export interface PreviousRange { from: string; to: string; days: number }

export interface WastagePeriod { value: number | null; uncosted: number; previous: Loaded<number | null>; range: PreviousRange }

export type StockSheet =
  | { kind: "wastage"; record: WastageRecord }
  | { kind: "wastageGroup"; group: WastageGroup; range: PreviousRange }
  | { kind: "invoice"; invoice: Loaded<InvoiceDetail>; flags: InvoiceIngestFlag[]; pdfs?: DocumentListState }
  | { kind: "stocktake"; stocktake: CountedStocktake; lines: Loaded<StocktakeLine[]>; notices: string[]; previous: CountedStocktake | null; options: CountedStocktake[]; changes: Loaded<ItemChange[]> }
  | { kind: "recipe"; recipe: RecipeCosting; composition: Loaded<RecipeComposition | null>; details: Loaded<RecipeDetails | null>; checkedAt: number }
  | null;

export interface StockModel {
  window: SalesWindow;
  headlines: StockHeadline[];
  chart: Loaded<WastageWeek[]>;
  chartFrom: string;
  reasons: Loaded<Ranked[]>;
  items: Loaded<Ranked[]>;
  suppliers: Loaded<{ name: string; value: number }[]>;
  overLimit: string[];
  uncostedDays: string[];
  runOut: CoverCheck | null;
  invoiceChecks: Loaded<FlaggedInvoice[]>;
  rowGrain: "day" | "week";
  rows: Loaded<StockRow[]>;
  wastageRecords: Loaded<WastageRecord[]>;
  wastagePeriod: Loaded<WastagePeriod> | null;
  invoices: Loaded<DataPage<InvoiceSummary>> | null;
  stocktakes: Loaded<CountedStocktake[]>;
  stocktakesFrom: string;
  cogs: Loaded<ActualCogs> | null;
  latestCounted: CogsWeek | null;
  variance: Loaded<StockVariance>;
  notices: StockNotices;
  cover: Loaded<StockCoverForecast>;
  recipes: Loaded<RecipeCosting[]>;
  sheet: StockSheet;
}

function rowOf(week: WeeklyReportWeek | undefined, id: string) {
  return week?.rows.find(row => row.id === id);
}

function dayValues(weeks: readonly WeeklyReportWeek[], id: string): Map<string, number | null> {
  const values = new Map<string, number | null>();
  for (const week of weeks) {
    const row = rowOf(week, id);
    week.dates.forEach((date, index) => values.set(date, row?.days[index] ?? null));
  }
  return values;
}

function weekLimit(weeks: readonly WeeklyReportWeek[], monday: string): number | null {
  const limit = rowOf(weeks.find(week => week.start === monday), "total_wastage_target_percent")?.total;
  return limit == null ? null : limit * 100;
}

export function wastageHeadline(window: SalesWindow, weeks: readonly WeeklyReportWeek[], scope: Scope): StockHeadline {
  const base: StockHeadline = { label: "Wastage %", unit: "percent", polarity: "lowerIsBetter", comparisons: [], figure: { kind: "loading" } };
  if (scope !== "both") return { ...base, figure: { kind: "missing", reason: STOCK_SCOPE } };
  if (!window.cutoff) return { ...base, figure: { kind: "missing", reason: "No trading day has finished yet" } };
  if (!weeks.length) return { ...base, figure: { kind: "missing", reason: "Wastage couldn't be loaded" } };
  const dates = datesOf(window.start, window.cutoff);
  const percent = dayValues(weeks, "total_wastage_percent");
  const wastage = dayValues(weeks, "total_wastage");
  const sales = dayValues(weeks, "net_sales");
  const complete = dates.filter(date => percent.get(date) != null && wastage.get(date) != null && sales.get(date));
  const left = dates.filter(date => !complete.includes(date));
  if (!complete.length) return { ...base, figure: { kind: "missing", reason: left.length ? `Wastage: ${dayList(left)} incomplete` : "No wastage recorded" } };
  const value = (complete.reduce((sum, date) => sum + (wastage.get(date) ?? 0), 0) / complete.reduce((sum, date) => sum + (sales.get(date) ?? 0), 0)) * 100;
  const limits = [...new Set(mondaysBetween(window.start, window.cutoff).map(monday => weekLimit(weeks, monday)))];
  const limit = limits.length === 1 ? limits[0] : null;
  const recorded = complete.reduce((sum, date) => sum + (wastage.get(date) ?? 0), 0);
  return {
    ...base,
    figure: { kind: "value", value, note: left.length ? { kind: "partial", text: `Without ${dayList(left)}` } : undefined },
    comparisons: limit === null ? [] : [{ kind: "target", value: limit }],
    note: `${Math.round(recorded).toLocaleString("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 })} recorded${limit === null && limits.length > 1 ? "; the limit changed during the period" : ""}`,
  };
}

export function purchasesHeadline(window: SalesWindow, purchases: Loaded<number | null>, scope: Scope): StockHeadline {
  const base: StockHeadline = { label: "Invoice purchases", unit: "currency", polarity: "neutral", comparisons: [], qualification: "Not COGS", figure: { kind: "loading" } };
  if (scope !== "both") return { ...base, figure: { kind: "missing", reason: STOCK_SCOPE } };
  if (!window.cutoff) return { ...base, figure: { kind: "missing", reason: "No trading day has finished yet" } };
  if (purchases.kind === "denied") return { ...base, figure: { kind: "denied", what: "invoice purchases" } };
  if (purchases.kind === "error") return { ...base, figure: { kind: "missing", reason: "Purchases couldn't be loaded" } };
  return { ...base, figure: purchases.value === null ? { kind: "missing", reason: "No invoices in this period" } : { kind: "value", value: purchases.value } };
}

export function cogsFor(week: CogsWeek, scope: Scope): { cogs: number | null; netSales: number | null } {
  if (scope === "both") return { cogs: week.cogs, netSales: week.netSales };
  const side = scope === "food" ? week.food : week.bev;
  return { cogs: side?.cogs ?? null, netSales: side?.netSales ?? null };
}

function cogsPercentOf(week: CogsWeek, scope: Scope): number | null {
  if (scope === "both") return week.cogsPercent;
  return (scope === "food" ? week.food : week.bev)?.cogsPercent ?? null;
}

function hasCogsPercent(week: CogsWeek, scope: Scope): boolean {
  const { cogs, netSales } = cogsFor(week, scope);
  return cogs !== null && netSales !== null && netSales > 0;
}

export function cogsWeekLabel(week: CogsWeek): string {
  return `${formatDay(week.weekStart, false)} – ${formatDay(week.weekEnd, false)}`;
}

function leftOutWeeks(weeks: readonly CogsWeek[]): string {
  const named = (list: readonly CogsWeek[]) => `the ${list.length === 1 ? "week" : "weeks"} of ${list.map(week => formatDay(week.weekStart, false)).join(", ")}`;
  const uncounted = weeks.filter(week => week.status === "NO_COUNT");
  const waiting = weeks.filter(week => week.status === "WAITING_FOR_COUNT");
  const others = weeks.filter(week => !uncounted.includes(week) && !waiting.includes(week));
  return [
    uncounted.length ? `No stock count for ${named(uncounted)}` : null,
    waiting.length ? `Waiting for a stock count for ${named(waiting)}` : null,
    others.length ? `Without ${named(others)}` : null,
  ].filter(Boolean).join(". ");
}

export async function loadLatestCounted(api: Pick<ReportingApi, "getActualCogs">, cogs: Loaded<ActualCogs> | null, firstMonday: string, scope: Scope): Promise<CogsWeek | null> {
  if (cogs?.kind !== "ok") return null;
  const { weeks } = cogs.value;
  if (weeks.some(week => week.cogs !== null) || !weeks.some(week => week.status === "WAITING_FOR_COUNT")) return null;
  const earlier = await load(api.getActualCogs(addDays(firstMonday, -COUNTED_WEEK_LOOKBACK * 7), addDays(firstMonday, -1)));
  return earlier.kind === "ok" ? earlier.value.weeks.filter(week => hasCogsPercent(week, scope)).at(-1) ?? null : null;
}

export function cogsHeadline(window: SalesWindow, cogs: Loaded<ActualCogs> | null, scope: Scope, latestCounted: CogsWeek | null = null): StockHeadline {
  const qualification = scope === "food" ? "Food" : scope === "bev" ? "Bev" : "Whole venue";
  const base: StockHeadline = { label: "COGS %", unit: "percent", polarity: "lowerIsBetter", comparisons: [], qualification, figure: { kind: "loading" } };
  const cutoff = window.cutoff;
  if (!cogs || !cutoff) return { ...base, figure: { kind: "missing", reason: "No trading day has finished yet" } };
  if (cogs.kind === "denied") return { ...base, figure: { kind: "denied", what: "COGS" } };
  if (cogs.kind === "error") return { ...base, figure: { kind: "missing", reason: "COGS couldn't be loaded" } };
  const weeks = cogs.value.weeks.filter(week => week.weekEnd <= cutoff);
  if (latestCounted) {
    const waiting = cogs.value.weeks.filter(week => week.status === "WAITING_FOR_COUNT").at(-1);
    const value = cogsFor(latestCounted, scope).cogs;
    const percent = cogsPercentOf(latestCounted, scope);
    if (waiting && value !== null && percent !== null) return {
      ...base,
      figure: { kind: "value", value: percent, note: { kind: "partial", text: `${cogsWeekLabel(latestCounted)}, the latest counted week. ${cogsWeekLabel(waiting)} is waiting for its stock count` } },
      note: cogsTotalNote(value, 1, scope),
    };
  }
  if (!weeks.length) return { ...base, figure: { kind: "missing", reason: "COGS is weekly, and no whole week in this period has finished yet" } };
  const complete = weeks.filter(week => hasCogsPercent(week, scope));
  if (!complete.length) {
    const sales = scope === "both" ? "Net sales are incomplete for the week" : `${qualification} sales aren't split for every day of the week`;
    return { ...base, figure: { kind: "missing", reason: weeks[0].missingReason ?? sales } };
  }
  const total = complete.reduce((sum, week) => sum + (cogsFor(week, scope).cogs ?? 0), 0);
  const sales = complete.reduce((sum, week) => sum + (cogsFor(week, scope).netSales ?? 0), 0);
  const left = weeks.filter(week => !complete.includes(week));
  const single = complete.length === 1 ? cogsPercentOf(complete[0], scope) : null;
  return {
    ...base,
    figure: { kind: "value", value: single ?? (total / sales) * 100, note: left.length ? { kind: "partial", text: leftOutWeeks(left) } : undefined },
    note: cogsTotalNote(total, complete.length, scope),
  };
}

export function wastageWeeks(mondays: readonly string[], weeks: readonly WeeklyReportWeek[]): WastageWeek[] {
  return mondays.map(monday => {
    const total = rowOf(weeks.find(week => week.start === monday), "total_wastage_percent")?.total;
    return { week: monday, percent: total == null ? null : total * 100, limit: weekLimit(weeks, monday) };
  });
}

export function rank(lines: readonly WastageLine[], key: (line: WastageLine) => string): Ranked[] {
  const groups = new Map<string, WastageLine[]>();
  for (const line of lines) groups.set(key(line), [...(groups.get(key(line)) ?? []), line]);
  return [...groups].map(([name, rows]) => ({
    name,
    value: rows.reduce((sum, row) => sum + (row.lineValue ?? 0), 0),
    lines: rows.length,
    uncosted: rows.filter(row => row.lineValue === null).length,
  })).sort((a, b) => b.value - a.value);
}

export function wastageRecords(lines: readonly WastageLine[]): WastageRecord[] {
  const groups = new Map<number, WastageLine[]>();
  for (const line of lines) groups.set(line.wastageRecordId, [...(groups.get(line.wastageRecordId) ?? []), line]);
  return [...groups].map(([id, rows]) => {
    const known = rows.flatMap(row => row.lineValue === null ? [] : [row.lineValue]);
    return {
      id,
      date: rows[0].date,
      lines: rows,
      value: known.length ? known.reduce((sum, value) => sum + value, 0) : null,
      known: known.length,
      uncosted: rows.length - known.length,
      reasons: [...new Set(rows.map(reasonOf))],
    };
  }).sort((a, b) => b.date.localeCompare(a.date));
}

export const NO_REASON = "No reason recorded";

export function reasonOf(line: WastageLine): string {
  return line.reason ?? NO_REASON;
}

const GROUP_KEY: Record<WastageGroupKind, (line: WastageLine) => string> = { item: line => line.productName, reason: reasonOf };

function costedValue(lines: readonly WastageLine[]): { value: number | null; uncosted: number } {
  const known = lines.flatMap(line => line.lineValue === null ? [] : [line.lineValue]);
  return { value: known.length ? known.reduce((sum, value) => sum + value, 0) : null, uncosted: lines.length - known.length };
}

export function previousRange(start: string, end: string, cutoff: string): PreviousRange {
  const length = datesOf(start, end).length;
  return { from: addDays(start, -length), to: addDays(cutoff, -length), days: datesOf(start, cutoff).length };
}

export function previousLabel(range: PreviousRange): string {
  return range.from === range.to ? `on ${formatDay(range.from, false)}` : `for ${formatDay(range.from, false)} to ${formatDay(range.to, false)}`;
}

export type ComparedFigure = Exclude<Figure, { kind: "loading" } | { kind: "notYetAvailable" }>;

export function wastageFigure(value: number | null, uncosted: number): ComparedFigure {
  if (value === null) return { kind: "missing", reason: "No costed wastage recorded" };
  return { kind: "value", value, note: uncosted ? { kind: "partial", text: `Without ${uncosted} uncosted ${uncosted === 1 ? "line" : "lines"}` } : undefined };
}

export function previousWastageFigure(previous: Loaded<number | null>): ComparedFigure {
  if (previous.kind === "denied") return { kind: "denied", what: "the previous period's wastage" };
  if (previous.kind === "error") return { kind: "missing", reason: "Couldn't load the previous period" };
  return previous.value === null ? { kind: "missing", reason: "No costed wastage recorded" } : { kind: "value", value: previous.value };
}

export function wastagePeriod(lines: readonly WastageLine[], previous: Loaded<readonly WastageLine[]>, range: PreviousRange): WastagePeriod {
  return { ...costedValue(lines), previous: map(previous, value => costedValue(value).value), range };
}

export function wastageGroup(lines: readonly WastageLine[], previous: Loaded<readonly WastageLine[]>, kind: WastageGroupKind, name: string): WastageGroup | null {
  const key = GROUP_KEY[kind];
  const own = lines.filter(line => key(line) === name).sort((a, b) => b.date.localeCompare(a.date) || a.lineId - b.lineId);
  if (!own.length) return null;
  const quantities = new Map<string | null, number>();
  for (const line of own) quantities.set(line.unit, (quantities.get(line.unit) ?? 0) + line.quantity);
  return {
    kind, name, lines: own, ...costedValue(own),
    quantities: [...quantities].map(([unit, quantity]) => ({ unit, quantity })),
    previous: map(previous, value => costedValue(value.filter(line => key(line) === name)).value),
  };
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

const MIN_SHARE_OF_TOTAL_IN_LINES = 0.98;

export function countStocktakes(stocktakes: readonly StocktakeHeader[]): CountedStocktake[] {
  const lines = median(stocktakes.map(take => take.lineCount));
  const values = median(stocktakes.flatMap(take => take.knownLineValue !== null && take.knownLineValue > 0 ? [take.knownLineValue] : []));
  const ordered = [...stocktakes].sort((a, b) => a.date.localeCompare(b.date));
  let previous: number | null = null;
  const counted = ordered.map(take => {
    const complete = take.knownLineValue !== null && take.knownLineValue > 0 && take.lineCount >= lines * 0.8 && take.knownLineValue > values / 2
      && take.knownLineValue >= (take.sourceTotalValue ?? 0) * MIN_SHARE_OF_TOTAL_IN_LINES;
    const change = complete && previous !== null && take.knownLineValue !== null ? take.knownLineValue - previous : null;
    if (complete) previous = take.knownLineValue;
    return { ...take, complete, change };
  });
  return counted.reverse();
}

function lineKey(line: StocktakeLine): string | null {
  const id = line.stockId ?? line.stockCode;
  return id === null ? null : `${id}`;
}

function byItem(lines: readonly StocktakeLine[]) {
  const items = new Map<string, { name: string; units: Map<string | null, { quantity: number | null; value: number | null }> }>();
  for (const line of lines) {
    const key = lineKey(line);
    if (key === null) continue;
    const item = items.get(key) ?? { name: line.productName, units: new Map() };
    const current = item.units.get(line.unit) ?? { quantity: 0, value: 0 };
    item.units.set(line.unit, {
      quantity: current.quantity === null || line.quantity === null ? null : current.quantity + line.quantity,
      value: current.value === null || line.lineValue === null ? null : current.value + line.lineValue,
    });
    items.set(key, item);
  }
  return items;
}

export function stocktakeChanges(now: readonly StocktakeLine[], before: readonly StocktakeLine[]): ItemChange[] {
  const current = byItem(now);
  const previous = byItem(before);
  const keys = [...new Set([...current.keys(), ...previous.keys()])];
  return keys.flatMap((key): ItemChange[] => {
    const a = previous.get(key);
    const b = current.get(key);
    const name = b?.name ?? a?.name ?? key;
    if (!a) return [...b!.units].map(([unit, counted]) => ({ key: `${key}-${unit}`, name, unit, before: null, now: counted.quantity, valueChange: counted.value, status: "new" as const }));
    if (!b) return [...a.units].map(([unit, counted]) => ({ key: `${key}-${unit}`, name, unit, before: counted.quantity, now: null, valueChange: counted.value === null ? null : -counted.value, status: "gone" as const }));
    const units = [...new Set([...a.units.keys(), ...b.units.keys()])];
    if (units.length !== 1 || !a.units.has(units[0]) || !b.units.has(units[0])) {
      return [{ key, name, unit: null, before: null, now: null, valueChange: null, status: "unit" as const }];
    }
    const unit = units[0];
    const x = a.units.get(unit)!;
    const y = b.units.get(unit)!;
    return [{
      key: `${key}-${unit}`, name, unit, before: x.quantity, now: y.quantity,
      valueChange: x.value === null || y.value === null ? null : y.value - x.value,
      status: x.quantity !== null && y.quantity !== null && Math.abs(y.quantity - x.quantity) < 1e-9 ? "same" as const : "changed" as const,
    }];
  }).sort((a, b) => Math.abs(b.valueChange ?? 0) - Math.abs(a.valueChange ?? 0));
}

export function comparisonFor(list: readonly CountedStocktake[], index: number, requested: number | null): { previous: CountedStocktake | null; options: CountedStocktake[] } {
  if (!list[index]?.complete) return { previous: null, options: [] };
  const options = list.slice(index + 1).filter(candidate => candidate.complete);
  return { previous: options.find(candidate => candidate.stocktakeId === requested) ?? options[0] ?? null, options };
}

function matchesFilter(change: ItemChange, filter: StocktakeChangeFilter): boolean {
  if (filter === "all") return true;
  if (filter === "changes") return change.status !== "same";
  return change.status === filter;
}

export function changeCounts(changes: readonly ItemChange[]): Record<StocktakeChangeFilter, number> {
  const counts = { changes: 0, changed: 0, new: 0, gone: 0, unit: 0, all: changes.length };
  for (const change of changes) {
    if (change.status !== "same") { counts.changes += 1; counts[change.status] += 1; }
  }
  return counts;
}

export function filterChanges(changes: readonly ItemChange[], filter: StocktakeChangeFilter, search: string): ItemChange[] {
  const needle = search.trim().toLowerCase();
  return changes.filter(change => matchesFilter(change, filter) && (!needle || change.name.toLowerCase().includes(needle)));
}

export function stockRows(window: SalesWindow, weeks: readonly WeeklyReportWeek[]): { grain: "day" | "week"; rows: StockRow[] } {
  if (!window.cutoff) return { grain: "day", rows: [] };
  const dates = datesOf(window.start, window.cutoff);
  const wastage = dayValues(weeks, "total_wastage");
  const sales = dayValues(weeks, "net_sales");
  const percent = dayValues(weeks, "total_wastage_percent");
  if (dates.length <= DAILY_ROWS_UP_TO) {
    return {
      grain: "day",
      rows: dates.map(date => {
        const value = percent.get(date);
        const limit = weekLimit(weeks, mondaysBetween(date, date)[0]);
        return { key: date, wastage: wastage.get(date) ?? null, sales: sales.get(date) ?? null, percent: value == null ? null : value * 100, limit, overLimit: value != null && limit !== null && value * 100 > limit };
      }),
    };
  }
  return {
    grain: "week",
    rows: mondaysBetween(window.start, window.cutoff).map(monday => {
      const week = weeks.find(candidate => candidate.start === monday);
      const total = rowOf(week, "total_wastage_percent")?.total;
      const limit = weekLimit(weeks, monday);
      return {
        key: monday,
        wastage: rowOf(week, "total_wastage")?.total ?? null,
        sales: rowOf(week, "net_sales")?.total ?? null,
        percent: total == null ? null : total * 100,
        limit,
        overLimit: week?.assessments.total_wastage_percent?.outcome === "ABOVE_LIMIT",
      };
    }),
  };
}

function overLimitWeeks(window: SalesWindow, weeks: readonly WeeklyReportWeek[]): string[] {
  if (!window.cutoff) return [];
  return mondaysBetween(window.start, window.cutoff).filter(monday => {
    const outcome = weeks.find(week => week.start === monday)?.assessments.total_wastage_percent?.outcome;
    return outcome === "ABOVE_LIMIT" || outcome === "OUTSIDE_RANGE";
  });
}

function sheetId(record: string | null, prefix: string): string | null {
  return record?.startsWith(`${prefix}:`) ? record.slice(prefix.length + 1) : null;
}

async function loadSheet(api: ReportingApi, record: string | null, context: {
  records: Loaded<WastageRecord[]>; stocktakes: Loaded<CountedStocktake[]>; recipes: Loaded<RecipeCosting[]>; flags: InvoiceIngestFlag[];
  lines: Loaded<WastageLine[]>; previous: Loaded<WastageLine[]>; range: PreviousRange | null; compare: number | null;
}): Promise<StockSheet> {
  const groupItem = sheetId(record, "wi");
  const groupReason = sheetId(record, "wr");
  if ((groupItem !== null || groupReason !== null) && context.lines.kind === "ok" && context.range) {
    const group = wastageGroup(context.lines.value, context.previous, groupItem !== null ? "item" : "reason", (groupItem ?? groupReason)!);
    return group ? { kind: "wastageGroup", group, range: context.range } : null;
  }
  const wastage = sheetId(record, "w");
  if (wastage && context.records.kind === "ok") {
    const found = context.records.value.find(candidate => String(candidate.id) === wastage);
    return found ? { kind: "wastage", record: found } : null;
  }
  const number = sheetId(record, "i");
  const invoiceId = sheetId(record, "iid");
  if (number || invoiceId) {
    const invoice = await load(number ? api.getInvoice(number) : api.getInvoiceById(invoiceId!));
    const key = invoice.kind === "ok" ? invoice.value.invoiceNumber : number;
    const pdfs = invoice.kind === "ok" ? await loadInvoicePdfs(api, invoice.value) : undefined;
    return { kind: "invoice", invoice, flags: context.flags.filter(flag => flag.invoiceNumber === key), pdfs };
  }
  const take = sheetId(record, "s");
  if (take && context.stocktakes.kind === "ok") {
    const list = context.stocktakes.value;
    const index = list.findIndex(candidate => String(candidate.stocktakeId) === take);
    if (index < 0) return null;
    const { previous, options } = comparisonFor(list, index, context.compare);
    const [counted, before] = await Promise.all([
      load(api.getStocktakeLines(list[index].stocktakeId)),
      previous ? load(api.getStocktakeLines(previous.stocktakeId).then(result => result.lines)) : Promise.resolve(null),
    ]);
    const lines = map(counted, value => value.lines);
    const changes: Loaded<ItemChange[]> = !before ? { kind: "ok", value: [] }
      : lines.kind !== "ok" ? lines : map(before, value => stocktakeChanges(lines.value, value));
    return { kind: "stocktake", stocktake: list[index], lines, notices: counted.kind === "ok" ? counted.value.notices : [], previous, options, changes };
  }
  const recipe = sheetId(record, "r");
  if (recipe && context.recipes.kind === "ok") {
    const found = context.recipes.value.find(candidate => String(candidate.recipeId) === recipe);
    if (!found) return null;
    const [composition, details] = await Promise.all([load(api.getRecipeComposition(found.recipeId)), load(api.getRecipeDetails(found.recipeId))]);
    return { kind: "recipe", recipe: found, composition, details, checkedAt: Date.now() };
  }
  return null;
}

export async function loadStock(api: ReportingApi, { period, scope, today, tab, page, search, record, compare = null }: {
  period: Period; scope: Scope; today: string; tab: StockTab; page: number; search: string | null; record: string | null; compare?: number | null;
}): Promise<StockModel> {
  const window = salesWindow(period, today);
  const allWeeks = chartWeeks(window, today);
  const mondays = allWeeks.filter(monday => addDays(monday, 6) < today);
  const reportMondays = [...new Set([...allWeeks, ...(window.cutoff ? mondaysBetween(window.start, window.cutoff) : [])])].sort();
  const cutoff = window.cutoff;
  const stocktakesFrom = [window.start, addDays(window.end < today ? window.end : today, -STOCKTAKE_WEEKS * 7)].sort()[0];
  const before = cutoff ? previousRange(window.start, window.end, cutoff) : null;
  const firstMonday = weekOf(window.start).start === window.start ? window.start : addDays(weekOf(window.start).start, 7);
  const varianceDates = varianceRange(window.start, window.end, today);
  const [weeksLoaded, summary, lines, wastage, flags, stocktakes, cover, recipes, invoices, previousWastage, cogs, variance] = await Promise.all([
    reportWeeks(api, reportMondays),
    cutoff ? load(api.getInventorySummary(window.start, cutoff)) : Promise.resolve(null),
    cutoff ? load(api.getInventoryLines(window.start, cutoff)) : Promise.resolve(null),
    cutoff ? load(api.getWastage(window.start, cutoff)) : Promise.resolve(null),
    load(api.listInvoiceFlags()),
    load(api.getStocktakes(stocktakesFrom, cutoff ?? addDays(today, -1))),
    load(api.getTopItemStockCover(COVER_DAYS)),
    load(api.getRecipes()),
    tab === "invoices" && cutoff
      ? load(api.listInvoices({ from: window.start, to: cutoff, ...(search?.trim() ? { supplier: search.trim() } : {}) }, Math.max(0, page - 1), INVOICE_PAGE_SIZE))
      : Promise.resolve(null),
    before ? load(api.getWastage(before.from, before.to)) : Promise.resolve(null),
    !cutoff ? Promise.resolve(null)
      : firstMonday <= cutoff ? load(api.getActualCogs(firstMonday, cutoff))
      : Promise.resolve({ kind: "ok" as const, value: { from: firstMonday, to: cutoff, weeks: [], basis: [] } }),
    load(api.getStockVariance(varianceDates.from, varianceDates.to)),
  ]);
  const latestCounted = await loadLatestCounted(api, cogs, firstMonday, scope);
  const weeks = weeksLoaded.kind === "ok" ? weeksLoaded.value : [];
  const wastageLines: Loaded<WastageLine[]> = wastage ? map(wastage, value => value.lines) : { kind: "ok", value: [] };
  const previousLines: Loaded<WastageLine[]> = previousWastage ? map(previousWastage, value => value.lines) : { kind: "ok", value: [] };
  const records = map(wastageLines, wastageRecords);
  const counted = map(stocktakes, value => countStocktakes(value.stocktakes));
  const openFlags = flags.kind === "ok" ? flags.value : [];
  const invoiceChecks = map(flags, flaggedInvoices);
  const rows = stockRows(window, weeks);
  const dayPercent = dayValues(weeks, "total_wastage_percent");
  const daySales = dayValues(weeks, "net_sales");
  const uncostedDays = wastageLines.kind === "ok"
    ? [...new Set(wastageLines.value.filter(line => line.lineValue === null).map(line => line.date))].sort()
    : [];
  return {
    window,
    headlines: [
      wastageHeadline(window, weeksLoaded.kind === "ok" ? weeks : [], scope),
      cogsHeadline(window, cogs, scope, latestCounted),
      purchasesHeadline(window, summary ? map(summary, value => value.purchases) : { kind: "ok", value: null }, scope),
    ],
    chart: map(weeksLoaded, () => wastageWeeks(mondays, weeks)),
    chartFrom: allWeeks[0],
    reasons: map(wastageLines, value => rank(value, reasonOf)),
    items: map(wastageLines, value => rank(value, line => line.productName)),
    suppliers: lines ? map(lines, value => value.cogsBySupplier.flatMap(row => row.lineTotal === null ? [] : [{ name: row.supplier, value: row.lineTotal }]).sort((a, b) => b.value - a.value)) : { kind: "ok", value: [] },
    overLimit: overLimitWeeks(window, weeks),
    uncostedDays: uncostedDays.filter(date => cutoff && date >= window.start && date <= cutoff && dayPercent.get(date) == null && daySales.get(date) != null),
    runOut: cover.kind === "ok" ? coverCheck(cover.value) : null,
    invoiceChecks,
    rowGrain: rows.grain,
    rows: map(weeksLoaded, () => rows.rows),
    wastageRecords: records,
    wastagePeriod: wastage && before ? map(wastageLines, value => wastagePeriod(value, previousLines, before)) : null,
    invoices,
    stocktakes: counted,
    stocktakesFrom,
    cogs,
    latestCounted,
    variance,
    notices: stockNotices({ summary, lines, wastage, stocktakes }),
    cover,
    recipes,
    sheet: await loadSheet(api, record, { records, stocktakes: counted, recipes, flags: openFlags, lines: wastageLines, previous: previousLines, range: before, compare }),
  };
}
