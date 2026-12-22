import type { DataApi, DataPage, ReconciliationException, ReconciliationRecord, RecomputeStatus, ResolutionRule, SourceValue } from "@/lib/api/types";
import { load, type Loaded } from "@/lib/sales/sales";
import type { ConflictTab } from "@/lib/url-state/data";
import { isIsoDate } from "@/lib/url-state/period";
import { sourceName } from "./sources";

export const CONFLICTS_PAGE_SIZE = 50;

export interface SourceFigure { source: string; name: string; quantity: number | null; amount: number | null; present: boolean }

export interface ConflictRow {
  key: string;
  kind: "daily" | "product";
  date: string;
  product: string | null;
  status: "conflict" | "missing";
  figures: SourceFigure[];
  gap: number | null;
}

const PRODUCT_VALUE = /^(-?[\d.]+) × \$(-?[\d.]+)$/;

export function figureOf(value: SourceValue): SourceFigure {
  const base = { source: value.source, name: sourceName(value.source) };
  if (value.value === null || value.value.trim() === "") return { ...base, quantity: null, amount: null, present: false };
  const product = PRODUCT_VALUE.exec(value.value.trim());
  if (product) return { ...base, quantity: Number(product[1]), amount: Number(product[2]), present: true };
  const amount = Number(value.value);
  return { ...base, quantity: null, amount: Number.isFinite(amount) ? amount : null, present: true };
}

function gapOf(figures: readonly SourceFigure[]): number | null {
  const amounts = figures.map(figure => figure.amount);
  if (amounts.length < 2 || amounts.some(amount => amount === null)) return null;
  const known = amounts as number[];
  return Math.round((Math.max(...known) - Math.min(...known)) * 100) / 100;
}

export function recordKey(kind: "daily" | "product", date: string, product?: string | null): string {
  return kind === "daily" ? `d:${date}` : `p:${date}:${product}`;
}

export function parseRecordKey(key: string | null): { kind: "daily"; date: string } | { kind: "product"; date: string; product: string } | null {
  if (!key) return null;
  const [prefix, date, ...rest] = key.split(":");
  if (!isIsoDate(date ?? "")) return null;
  if (prefix === "d" && !rest.length) return { kind: "daily", date };
  if (prefix === "p" && rest.length) return { kind: "product", date, product: rest.join(":") };
  return null;
}

export function conflictRow(kind: "daily" | "product", exception: ReconciliationException): ConflictRow {
  const date = kind === "daily" ? exception.recordId : exception.id.split(":")[0];
  const product = kind === "product" ? exception.recordId : null;
  const figures = exception.sources.map(figureOf);
  return { key: recordKey(kind, date, product), kind, date, product, status: exception.status, figures, gap: gapOf(figures) };
}

const CUSTOM: Record<string, string> = { flag: "Ask every time", highest: "Use the higher figure", lowest: "Use the lower figure", newest: "Use the newest figure" };

const ENTITY: Record<string, string> = { daily_sales: "Daily sales", product_sales: "Product sales" };

export interface RuleLine { id: string; subject: string; rule: string; updatedAt: string; updatedBy: string }

export function subjectOf(entityType: string, fieldKey: string): string {
  const entity = ENTITY[entityType] ?? entityType;
  return fieldKey === "*" ? `${entity}, every item` : fieldKey === entityType ? entity : `${entity}, ${fieldKey}`;
}

export function ruleLine(rule: ResolutionRule): RuleLine {
  const subject = subjectOf(rule.entityType, rule.fieldKey);
  const order = rule.sourcePriority?.map(sourceName) ?? [];
  const tolerance = rule.flagDifferences === false ? "; differences aren't flagged" : rule.agreementTolerance ? `; differences up to $${rule.agreementTolerance} count as agreeing` : "";
  const text = rule.strategy === "priority" && order.length
    ? `Use ${order[0]}${order.length > 1 ? `, then ${order.slice(1).join(", then ")}` : ""}${tolerance}`
    : rule.strategy === "manual" ? "Ask every time" : CUSTOM[rule.customLogic ?? "flag"];
  return { id: rule.id, subject, rule: text, updatedAt: rule.updatedAt, updatedBy: rule.updatedBy };
}

export interface ConflictSheetModel {
  key: string;
  kind: "daily" | "product";
  date: string;
  product: string | null;
  record: Loaded<ReconciliationRecord>;
}

export interface ConflictsModel {
  daily: Loaded<DataPage<ReconciliationException>>;
  products: Loaded<DataPage<ReconciliationException>>;
  rules: Loaded<ResolutionRule[]> | null;
  recompute: Loaded<RecomputeStatus> | null;
  sheet: ConflictSheetModel | null;
}

export async function loadConflicts(api: DataApi, tab: ConflictTab, page: number, record: string | null): Promise<ConflictsModel> {
  const index = Math.max(0, page - 1);
  const target = parseRecordKey(record);
  const [daily, products, rules, recompute, sheetRecord] = await Promise.all([
    load(api.listReconciliationExceptions(tab === "daily" ? index : 0, CONFLICTS_PAGE_SIZE)),
    load(api.listProductExceptions(tab === "products" ? index : 0, CONFLICTS_PAGE_SIZE)),
    tab === "rules" ? load(api.listResolutionRules()) : null,
    load(api.getRecomputeStatus()),
    target ? load(target.kind === "daily" ? api.getReconciliationRecord(target.date) : api.getProductRecord(target.date, target.product)) : null,
  ]);
  const sheet = target && sheetRecord ? {
    key: record!, kind: target.kind, date: target.date, product: target.kind === "product" ? target.product : null, record: sheetRecord,
  } : null;
  return { daily, products, rules, recompute, sheet };
}
