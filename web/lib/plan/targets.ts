import { isApiError } from "@/lib/api/errors";
import type { Api, WeeklyReportWeek, WeeklyTarget, WeeklyTargetEdit } from "@/lib/api/types";
import { addDays } from "@/lib/url-state/period";

export type TargetKind = "amount" | "percent" | "band";

export interface TargetRowDef {
  key: string;
  label: string;
  group: string;
  kind: TargetKind;
  fields: readonly string[];
  actualRow?: string;
}

export const TARGET_ROWS: readonly TargetRowDef[] = [
  { key: "sales", label: "Total", group: "Net sales", kind: "amount", fields: ["sales_target"], actualRow: "net_sales" },
  { key: "food-sales", label: "Food", group: "Net sales", kind: "amount", fields: ["food_target"], actualRow: "food_sales" },
  { key: "bev-sales", label: "Bev", group: "Net sales", kind: "amount", fields: ["beverage_target"], actualRow: "beverage_sales" },
  { key: "food-cogs", label: "Food", group: "COGS % of sales", kind: "percent", fields: ["food_cogs_target_percent"] },
  { key: "bev-cogs", label: "Bev", group: "COGS % of sales", kind: "percent", fields: ["beverage_cogs_target_percent"] },
  { key: "wastage", label: "Total", group: "Wastage limit, % of sales", kind: "percent", fields: ["total_wastage_target_percent"] },
  { key: "food-wastage", label: "Food", group: "Wastage limit, % of sales", kind: "percent", fields: ["food_wastage_target_percent"] },
  { key: "bev-wastage", label: "Bev", group: "Wastage limit, % of sales", kind: "percent", fields: ["beverage_wastage_target_percent"] },
  { key: "food-variance", label: "Food", group: "Stock variance band", kind: "band", fields: ["food_variance_target_min", "food_variance_target_max"] },
  { key: "bev-variance", label: "Bev", group: "Stock variance band", kind: "band", fields: ["beverage_variance_target_min", "beverage_variance_target_max"] },
];

export const PENDING_TARGET_ROWS = [
  { label: "Labour %", needs: "Needs labour targets stored for Both, Admin included" },
  { label: "Prime cost %", needs: "Needs stock valuation from Cooking the Books" },
  { label: "Cash variance band", needs: "Needs the takings source" },
  { label: "Budget lines with a note", needs: "Needs notes stored with each target" },
] as const;

export function unitOf(kind: TargetKind): "currency" | "percent" {
  return kind === "amount" ? "currency" : "percent";
}

export function targetRow(key: string): TargetRowDef | undefined {
  return TARGET_ROWS.find(row => row.key === key);
}

export function fyMondays(endYear: number): string[] {
  const start = `${endYear - 1}-07-01`;
  const offset = (8 - new Date(`${start}T00:00:00Z`).getUTCDay()) % 7;
  const weeks: string[] = [];
  for (let monday = addDays(start, offset); monday <= `${endYear}-06-30`; monday = addDays(monday, 7)) weeks.push(monday);
  return weeks;
}

export interface TargetCell {
  values: (number | null)[];
  setThisWeek: boolean;
  setFrom: string | null;
  source: string | null;
}

export interface TargetGridRow {
  def: TargetRowDef;
  cells: TargetCell[];
}

export interface TargetGrid {
  endYear: number;
  weeks: string[];
  rows: TargetGridRow[];
}

export type TargetGridResult = { kind: "ok"; grid: TargetGrid } | { kind: "denied" } | { kind: "error" };

export function cellFor(def: TargetRowDef, week: string, effective: readonly WeeklyTarget[]): TargetCell {
  const found = def.fields.map(field => effective.find(target => target.id === field));
  const latest = found.filter((target): target is WeeklyTarget => !!target)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
  return {
    values: found.map(target => target?.value ?? null),
    setThisWeek: found.some(target => target?.effectiveFrom === week),
    setFrom: latest?.effectiveFrom ?? null,
    source: latest?.source ?? null,
  };
}

export function buildGrid(endYear: number, weeks: string[], effectiveByWeek: readonly (readonly WeeklyTarget[])[]): TargetGrid {
  return {
    endYear,
    weeks,
    rows: TARGET_ROWS.map(def => ({ def, cells: weeks.map((week, index) => cellFor(def, week, effectiveByWeek[index])) })),
  };
}

export async function loadTargetGrid(api: Pick<Api, "getWeeklyTargets">, endYear: number): Promise<TargetGridResult> {
  const weeks = fyMondays(endYear);
  try {
    return { kind: "ok", grid: buildGrid(endYear, weeks, await Promise.all(weeks.map(week => api.getWeeklyTargets(week)))) };
  } catch (error) {
    if (isApiError(error) && error.status === 403) return { kind: "denied" };
    return { kind: "error" };
  }
}

export function toStored(kind: TargetKind, entered: number): number {
  return kind === "amount" ? Math.round(entered * 100) / 100 : Math.round(entered * 100) / 10_000;
}

export function toEntered(kind: TargetKind, stored: number): number {
  return kind === "amount" ? stored : Math.round(stored * 1_000_000) / 10_000;
}

export function restoreAfter(fields: readonly string[], lastWeek: string, after: readonly WeeklyTarget[]): WeeklyTargetEdit | null {
  const values: Record<string, number> = {};
  for (const field of fields) {
    const inherited = after.find(target => target.id === field);
    if (inherited && inherited.effectiveFrom <= lastWeek) values[field] = inherited.value;
  }
  return Object.keys(values).length ? { effectiveFrom: addDays(lastWeek, 7), values } : null;
}

export async function saveWeeks(
  api: Pick<Api, "getWeeklyTargets" | "saveWeeklyTargets">,
  def: TargetRowDef,
  valuesByWeek: ReadonlyMap<string, number[]>,
): Promise<void> {
  const weeks = [...valuesByWeek.keys()].sort();
  if (!weeks.length) return;
  const restoring: WeeklyTargetEdit[] = [];
  for (const week of weeks) {
    const next = addDays(week, 7);
    if (valuesByWeek.has(next)) continue;
    const restore = restoreAfter(def.fields, week, await api.getWeeklyTargets(next));
    if (restore) restoring.push(restore);
  }
  for (const edit of restoring) await api.saveWeeklyTargets(edit);
  for (const week of weeks) {
    const values = valuesByWeek.get(week)!;
    await api.saveWeeklyTargets({ effectiveFrom: week, values: Object.fromEntries(def.fields.map((field, index) => [field, values[index]])) });
  }
}

export type FillRule =
  | { kind: "set"; values: number[] }
  | { kind: "step"; from: number; to: number }
  | { kind: "lastYear"; percent: number };

export function fillValues(rule: FillRule, def: TargetRowDef, weeks: readonly string[], lastYear: readonly (number | null)[] = []): Map<string, number[]> {
  const out = new Map<string, number[]>();
  weeks.forEach((week, index) => {
    switch (rule.kind) {
      case "set":
        out.set(week, rule.values.map(value => toStored(def.kind, value)));
        return;
      case "step": {
        const share = weeks.length === 1 ? 1 : index / (weeks.length - 1);
        out.set(week, [toStored(def.kind, rule.from + (rule.to - rule.from) * share)]);
        return;
      }
      case "lastYear": {
        const actual = lastYear[index];
        if (actual === null || actual === undefined) return;
        out.set(week, [toStored(def.kind, Math.round(actual * (1 + rule.percent / 100)))]);
      }
    }
  });
  return out;
}

export async function lastYearActuals(api: Pick<Api, "getWeeklyReport">, def: TargetRowDef, weeks: readonly string[]): Promise<(number | null)[]> {
  if (!def.actualRow || !weeks.length) return weeks.map(() => null);
  const shifted = weeks.map(week => addDays(week, -364));
  const totals = new Map<string, number | null>();
  for (let index = 0; index < shifted.length; index += 13) {
    const chunk = shifted.slice(index, index + 13);
    const span = Math.round((Date.parse(chunk.at(-1)!) - Date.parse(chunk[0])) / 604_800_000) + 1;
    const report = await api.getWeeklyReport(chunk[0], span);
    for (const week of report.weeks) totals.set(week.start, totalOf(week, def.actualRow));
  }
  return shifted.map(week => totals.get(week) ?? null);
}

function totalOf(week: WeeklyReportWeek, row: string): number | null {
  const found = week.rows.find(candidate => candidate.id === row);
  if (!found || found.days.some(day => day === null)) return null;
  return found.total;
}
