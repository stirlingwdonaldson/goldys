import type { SalesNature, StocktakeLine, WastageLine } from "@/lib/api";

export function missingHint(missing: number, what: "cost" | "value") {
  if (missing === 0) return `Every line has a ${what}`;
  return `${missing} ${missing === 1 ? "line" : "lines"} without a ${what} not included`;
}

export interface KnownSum { value: number | null; missing: number }

export function sumKnown(values: (number | null)[]): KnownSum {
  let value: number | null = null;
  let missing = 0;
  for (const v of values) {
    if (v === null) missing++;
    else value = (value ?? 0) + v;
  }
  return { value: value === null ? null : round(value), missing };
}

function round(v: number, places = 4) {
  const f = 10 ** places;
  return Math.round(v * f) / f;
}

export function weekStart(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export interface WasteWeek { week: string; value: number | null; lines: number; missing: number }

export function wastageByWeek(lines: WastageLine[], from: string, to: string): WasteWeek[] {
  const byWeek = new Map<string, WastageLine[]>();
  for (const line of lines) {
    const key = weekStart(line.date);
    byWeek.set(key, [...(byWeek.get(key) ?? []), line]);
  }
  const weeks: WasteWeek[] = [];
  const cursor = new Date(`${weekStart(from)}T00:00:00Z`);
  const last = weekStart(to);
  while (cursor.toISOString().slice(0, 10) <= last) {
    const week = cursor.toISOString().slice(0, 10);
    const rows = byWeek.get(week) ?? [];
    const sum = sumKnown(rows.map(r => r.lineValue));
    weeks.push({ week, value: sum.value, lines: rows.length, missing: sum.missing });
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }
  return weeks;
}

export interface WasteGroup {
  key: string;
  label: string;
  lines: number;
  records: number;
  quantity: number | null;
  unit: string | null;
  value: number | null;
  missingValue: number;
  share: number | null;
  lastDate: string;
}

export type WasteGrouping = "item" | "reason" | "type";

export const SALES_NATURE_LABEL: Record<SalesNature, string> = {
  FOOD: "Food", BEVERAGE: "Drinks", OTHER: "Other", UNKNOWN: "Not classified",
};

export const NO_REASON = "No reason recorded";

function groupKey(line: WastageLine, by: WasteGrouping): { key: string; label: string } {
  if (by === "item") return { key: `${line.productName}\u0000${line.unit ?? ""}`, label: line.productName };
  if (by === "reason") return { key: line.reason ?? "", label: line.reason?.trim() || NO_REASON };
  return { key: line.salesNature, label: SALES_NATURE_LABEL[line.salesNature] ?? line.salesNature };
}

export function groupWastage(lines: WastageLine[], by: WasteGrouping): WasteGroup[] {
  const groups = new Map<string, { label: string; rows: WastageLine[] }>();
  for (const line of lines) {
    const { key, label } = groupKey(line, by);
    const group = groups.get(key) ?? { label, rows: [] };
    group.rows.push(line);
    groups.set(key, group);
  }
  const total = sumKnown(lines.map(l => l.lineValue)).value;
  return [...groups.entries()].map(([key, { label, rows }]) => {
    const units = new Set(rows.map(r => r.unit));
    const oneUnit = units.size === 1;
    const sum = sumKnown(rows.map(r => r.lineValue));
    return {
      key, label, lines: rows.length,
      records: new Set(rows.map(r => r.wastageRecordId)).size,
      quantity: oneUnit ? round(rows.reduce((q, r) => q + r.quantity, 0)) : null,
      unit: oneUnit ? rows[0].unit : null,
      value: sum.value, missingValue: sum.missing,
      share: total && sum.value !== null ? sum.value / total : null,
      lastDate: rows.reduce((d, r) => (r.date > d ? r.date : d), rows[0].date),
    };
  }).sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || b.lines - a.lines || a.label.localeCompare(b.label));
}

export interface WasteRecord {
  recordId: number;
  date: string;
  lines: number;
  value: number | null;
  missingValue: number;
  reasons: string[];
  items: string[];
}

export function wastageRecords(lines: WastageLine[]): WasteRecord[] {
  const records = new Map<number, WastageLine[]>();
  for (const line of lines) records.set(line.wastageRecordId, [...(records.get(line.wastageRecordId) ?? []), line]);
  return [...records.entries()].map(([recordId, rows]) => {
    const sum = sumKnown(rows.map(r => r.lineValue));
    return {
      recordId,
      date: rows.reduce((d, r) => (r.date > d ? r.date : d), rows[0].date),
      lines: rows.length, value: sum.value, missingValue: sum.missing,
      reasons: [...new Set(rows.map(r => r.reason?.trim() || NO_REASON))],
      items: [...new Set(rows.map(r => r.productName))],
    };
  }).sort((a, b) => b.date.localeCompare(a.date) || b.recordId - a.recordId);
}

export interface AreaSummary { area: string; lines: number; value: number | null; missingValue: number }

export const NO_AREA = "No area recorded";

export function stocktakeAreas(lines: StocktakeLine[]): AreaSummary[] {
  const areas = new Map<string, StocktakeLine[]>();
  for (const line of lines) {
    const key = line.area?.trim() || NO_AREA;
    areas.set(key, [...(areas.get(key) ?? []), line]);
  }
  return [...areas.entries()].map(([area, rows]) => {
    const sum = sumKnown(rows.map(r => r.lineValue));
    return { area, lines: rows.length, value: sum.value, missingValue: sum.missing };
  }).sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
}

export type CountChangeStatus = "CHANGED" | "UNCHANGED" | "NEW" | "NOT_COUNTED" | "UNIT_CHANGED" | "NO_IDENTITY";

export interface CountChange {
  key: string;
  productName: string;
  stockCode: string | null;
  areas: string[];
  unit: string | null;
  previousQuantity: number | null;
  currentQuantity: number | null;
  quantityChange: number | null;
  previousValue: number | null;
  currentValue: number | null;
  valueChange: number | null;
  status: CountChangeStatus;
}

interface CountedItem {
  identity: string | null;
  productName: string; stockCode: string | null; unit: string | null; areas: Set<string>;
  quantity: number | null; value: number | null;
}

function identityOf(line: StocktakeLine): string | null {
  if (line.stockId !== null) return `id:${line.stockId}`;
  if (line.stockCode?.trim()) return `code:${line.stockCode.trim()}`;
  return null;
}

function countedItems(lines: StocktakeLine[]): Map<string, CountedItem> {
  const items = new Map<string, CountedItem>();
  for (const line of lines) {
    const identity = identityOf(line);
    const key = identity === null ? `none:${line.sourceRecordRef}` : `${identity}|${line.unit ?? ""}`;
    const item = items.get(key);
    const area = line.area?.trim() || NO_AREA;
    if (!item) {
      items.set(key, { identity, productName: line.productName, stockCode: line.stockCode, unit: line.unit,
        areas: new Set([area]), quantity: line.quantity, value: line.lineValue });
    } else {
      item.areas.add(area);
      item.quantity = item.quantity === null || line.quantity === null ? null : round(item.quantity + line.quantity);
      item.value = item.value === null || line.lineValue === null ? null : round(item.value + line.lineValue);
    }
  }
  return items;
}

function difference(current: number | null, previous: number | null): number | null {
  return current === null || previous === null ? null : round(current - previous);
}

export function compareStocktakes(current: StocktakeLine[], previous: StocktakeLine[]): CountChange[] {
  const now = countedItems(current);
  const before = countedItems(previous);
  const identities = (items: Map<string, CountedItem>) => new Set([...items.values()].map(i => i.identity).filter(Boolean));
  const nowIds = identities(now);
  const beforeIds = identities(before);
  const rows: CountChange[] = [];
  for (const key of new Set([...now.keys(), ...before.keys()])) {
    const cur = now.get(key);
    const prev = before.get(key);
    const item = (cur ?? prev)!;
    let status: CountChangeStatus;
    if (item.identity === null) status = "NO_IDENTITY";
    else if (cur && prev) status = cur.quantity !== null && cur.quantity === prev.quantity ? "UNCHANGED" : "CHANGED";
    else if (cur) status = beforeIds.has(item.identity) ? "UNIT_CHANGED" : "NEW";
    else status = nowIds.has(item.identity) ? "UNIT_CHANGED" : "NOT_COUNTED";
    rows.push({
      key, productName: item.productName, stockCode: item.stockCode,
      areas: [...new Set([...(cur?.areas ?? []), ...(prev?.areas ?? [])])].sort(),
      unit: item.unit,
      previousQuantity: prev?.quantity ?? null, currentQuantity: cur?.quantity ?? null,
      quantityChange: cur && prev ? difference(cur.quantity, prev.quantity) : null,
      previousValue: prev?.value ?? null, currentValue: cur?.value ?? null,
      valueChange: cur && prev ? difference(cur.value, prev.value) : null,
      status,
    });
  }
  return rows.sort((a, b) => Math.abs(b.valueChange ?? 0) - Math.abs(a.valueChange ?? 0) || a.productName.localeCompare(b.productName));
}

export type CountGap = "NO_LINES" | "FEW_LINES" | "NO_VALUE" | "LOW_VALUE";

export const COUNT_GAP_LABEL: Record<CountGap, string> = {
  NO_LINES: "No count lines",
  FEW_LINES: "Far fewer lines than usual",
  NO_VALUE: "Counted value is $0 or missing",
  LOW_VALUE: "Counted value far below usual",
};

export interface CountAssessment { complete: boolean; gaps: CountGap[] }

export const MIN_LINE_SHARE = 0.8;
export const MIN_VALUE_SHARE = 0.5;

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function assessStocktakes<T extends { stocktakeId: number; lineCount: number; knownLineValue: number | null }>(stocktakes: T[]): Map<number, CountAssessment> {
  const typicalLines = median(stocktakes.filter(s => s.lineCount > 0).map(s => s.lineCount));
  const typicalValue = median(stocktakes.map(s => s.knownLineValue).filter((v): v is number => v !== null && v > 0));
  return new Map(stocktakes.map(s => {
    const gaps: CountGap[] = [];
    if (s.lineCount === 0) gaps.push("NO_LINES");
    else if (typicalLines !== null && s.lineCount < typicalLines * MIN_LINE_SHARE) gaps.push("FEW_LINES");
    if (s.knownLineValue === null || s.knownLineValue <= 0) gaps.push("NO_VALUE");
    else if (typicalValue !== null && s.knownLineValue < typicalValue * MIN_VALUE_SHARE) gaps.push("LOW_VALUE");
    return [s.stocktakeId, { complete: gaps.length === 0, gaps }];
  }));
}
