import type { Api, InvoiceIngestFlag, RecipeCosting, ReconciliationException, RecomputeStatus } from "@/lib/api/types";
import { load, type Loaded } from "@/lib/sales/sales";
import { flaggedInvoices, flaggedName, invoiceFlagDetail, invoiceFlagLabel, type FlaggedInvoice } from "@/lib/stock/invoice-flags";
import { hasNoMatchedPrice } from "@/lib/stock/recipes";
import { withStockState } from "@/lib/url-state/parsers";
import { addDays, dayLabel } from "@/lib/url-state/period";
import { conflictRow, parseRecordKey, type ConflictSheetModel } from "./conflicts";
import { formatWhen, SOURCE_RECORD_PREFIX, SOURCE_WINDOW_DAYS, sourceIssues, summariseSources, type SourceSheetModel, type SourceState } from "./sources";

export type ReviewTone = "bad" | "caution" | "info";

export interface ReviewItem {
  id: string;
  tone: ReviewTone;
  title: string;
  detail: string;
  area: string;
  target: { record: string } | { href: string };
}

export interface ReviewInput {
  sourceIssues: ReturnType<typeof sourceIssues> | null;
  daily: ReconciliationException[] | null;
  dailyTotal: number;
  products: ReconciliationException[] | null;
  productsTotal: number;
  flags: InvoiceIngestFlag[] | null;
  recipes: RecipeCosting[] | null;
  recompute: RecomputeStatus | null;
}

export const PRODUCTS_LISTED = 3;
export const INVOICES_LISTED = 3;

const SOURCE_TONE: Record<Exclude<SourceState, "ok">, ReviewTone> = { signIn: "bad", failing: "bad", gaps: "bad", held: "caution", late: "caution", nothing: "info" };

const names = (figures: readonly { name: string }[]) => figures.map(figure => figure.name).join(" and ") || "No source";

const possessive = (name: string) => name.endsWith("s") ? `${name}'` : `${name}'s`;

const plural = (count: number, one: string, many: string) => `${count.toLocaleString("en-AU")} ${count === 1 ? one : many}`;

function invoiceItem(group: FlaggedInvoice): ReviewItem {
  const name = flaggedName(group);
  const [only] = group.flags;
  const title = group.flags.length === 1 ? (name ? `${name}: ${invoiceFlagLabel(only.flagType)}` : invoiceFlagLabel(only.flagType))
    : `${name ?? "An invoice"} has ${group.flags.length} checks`;
  const detail = group.flags.length === 1 ? invoiceFlagDetail(only) ?? "Check it against the supplier's copy."
    : group.flags.map(flag => `${invoiceFlagLabel(flag.flagType)}: ${invoiceFlagDetail(flag) ?? "no detail given"}`).join(". ");
  return { id: group.key, tone: "caution", area: "Stock & COGS", title, detail,
    target: { href: group.invoiceNumber ? `/invoices/${encodeURIComponent(group.invoiceNumber)}` : withStockState("/stock", { tab: "invoices" }) } };
}

export function buildReviewQueue(input: ReviewInput): ReviewItem[] {
  const items: ReviewItem[] = [];
  if (input.recompute?.state === "failed") {
    items.push({ id: "recompute", tone: "bad", area: "Rules", target: { href: "/data/conflicts?tab=rules" },
      title: "A rule change didn't finish applying", detail: "Some figures may still follow the old rule." });
  }
  for (const issue of input.sourceIssues ?? []) {
    items.push({ id: `source:${issue.source}:${issue.state}`, tone: SOURCE_TONE[issue.state], area: "Sources",
      title: issue.title, detail: issue.detail, target: { record: `${SOURCE_RECORD_PREFIX}${issue.source}` } });
  }
  for (const exception of input.daily ?? []) {
    const row = conflictRow("daily", exception);
    items.push({ id: row.key, tone: "bad", area: "Conflicts", target: { record: row.key },
      ...(row.status === "conflict" ? {
        title: `Sales sources disagree on ${dayLabel(row.date)}`,
        detail: "Net sales for that day uses whichever figure you choose.",
      } : {
        title: `${names(row.figures.filter(figure => !figure.present))} didn't send sales for ${dayLabel(row.date)}`,
        detail: `Use ${possessive(names(row.figures.filter(figure => figure.present)))} figure, or wait for it to arrive.`,
      }) });
  }
  if (input.dailyTotal > (input.daily?.length ?? 0)) {
    items.push({ id: "daily:more", tone: "bad", area: "Conflicts", target: { href: "/data/conflicts" },
      title: `${plural(input.dailyTotal - (input.daily?.length ?? 0), "more day", "more days")} where sales sources disagree`, detail: "Listed under Conflicts and rules." });
  }
  const products = (input.products ?? []).map(exception => conflictRow("product", exception));
  const listProducts = input.productsTotal <= PRODUCTS_LISTED;
  if (listProducts) {
    for (const row of products) {
      items.push({ id: row.key, tone: "caution", area: "Conflicts", target: { record: row.key },
        title: row.status === "conflict" ? `Sources disagree on ${row.product} sold ${dayLabel(row.date)}`
          : `${names(row.figures.filter(figure => !figure.present))} has no ${row.product} sales for ${dayLabel(row.date)}`,
        detail: "Changes top sellers and category mix." });
    }
  } else {
    items.push({ id: "products", tone: "caution", area: "Conflicts", target: { href: "/data/conflicts?tab=products" },
      title: `Sources disagree on ${plural(input.productsTotal, "item sold", "items sold")}`, detail: "Changes top sellers and category mix." });
  }
  const flagged = flaggedInvoices(input.flags ?? []);
  if (flagged.length > INVOICES_LISTED) {
    items.push({ id: "invoices", tone: "caution", area: "Stock & COGS", target: { href: withStockState("/stock", { tab: "invoices" }) },
      title: `${plural(flagged.length, "invoice needs", "invoices need")} checking`, detail: "Invoice purchases may be off until they're checked." });
  } else {
    for (const group of flagged) items.push(invoiceItem(group));
  }
  const overdue = (input.recipes ?? []).filter(recipe => recipe.stale);
  if (overdue.length) {
    items.push({ id: "recipes", tone: "info", area: "Stock & COGS", target: { href: withStockState("/stock", { tab: "recipes" }) },
      title: `${plural(overdue.length, "recipe is", "recipes are")} overdue for costing`, detail: "Their cost per portion may be out of date." });
  }
  const unpriced = (input.recipes ?? []).filter(hasNoMatchedPrice);
  if (unpriced.length) {
    items.push({ id: "recipes:unpriced", tone: "info", area: "Stock & COGS", target: { href: withStockState("/stock", { tab: "recipes" }) },
      title: `${plural(unpriced.length, "recipe has", "recipes have")} no matched selling price`,
      detail: "GP % can't be worked out until a POS item is matched. Sub-recipes and items not sold on their own show here too." });
  }
  const rank: Record<ReviewTone, number> = { bad: 0, caution: 1, info: 2 };
  return items.map((item, index) => ({ item, index })).sort((a, b) => rank[a.item.tone] - rank[b.item.tone] || a.index - b.index).map(({ item }) => item);
}

export interface ReviewModel {
  items: ReviewItem[];
  unchecked: string[];
  sourceSheet: SourceSheetModel | null;
  conflictSheet: ConflictSheetModel | null;
}

const value = <T>(loaded: Loaded<T>): T | null => loaded.kind === "ok" ? loaded.value : null;

export async function loadReview(api: Api, today: string, record: string | null): Promise<ReviewModel> {
  const target = parseRecordKey(record);
  const [connectors, completeness, daily, products, flags, recipes, recompute, failures, conflictRecord] = await Promise.all([
    load(api.listConnectorStatuses()),
    load(api.getDataCompleteness(addDays(today, -SOURCE_WINDOW_DAYS), addDays(today, -1))),
    load(api.listReconciliationExceptions(0, 50)),
    load(api.listProductExceptions(0, PRODUCTS_LISTED)),
    load(api.listInvoiceFlags()),
    load(api.getRecipes()),
    load(api.getRecomputeStatus()),
    record?.startsWith(SOURCE_RECORD_PREFIX) ? load(api.listConnectorFailures(0)) : null,
    target ? load(target.kind === "daily" ? api.getReconciliationRecord(target.date) : api.getProductRecord(target.date, target.product)) : null,
  ]);
  const covered = new Set((value(daily)?.items ?? []).filter(row => row.status === "missing")
    .flatMap(row => row.sources.filter(source => source.value === null).map(source => `${source.source.toUpperCase()}:${row.recordId}`)));
  const sources = connectors.kind === "ok"
    ? summariseSources(connectors.value,
      (value(completeness)?.days ?? []).filter(day => !covered.has(`${day.source.toUpperCase()}:${day.date}`)),
      value(completeness)?.sources ?? [])
    : null;
  const unchecked = [
    connectors.kind !== "ok" ? "sources" : null,
    completeness.kind !== "ok" ? "which days each source sent and whether any is late or needs sign-in" : null,
    daily.kind !== "ok" ? "daily sales conflicts" : null,
    products.kind !== "ok" ? "items sold conflicts" : null,
    flags.kind !== "ok" ? "invoice checks" : null,
    recipes.kind !== "ok" ? "recipe costing" : null,
  ].filter((what): what is string => what !== null);
  const items = buildReviewQueue({
    sourceIssues: sources ? sourceIssues(sources, iso => formatWhen(iso, today)) : null,
    daily: value(daily)?.items ?? null,
    dailyTotal: value(daily)?.total ?? 0,
    products: value(products)?.items ?? null,
    productsTotal: value(products)?.total ?? 0,
    flags: value(flags),
    recipes: value(recipes),
    recompute: value(recompute),
  });
  const code = record?.startsWith(SOURCE_RECORD_PREFIX) ? record.slice(SOURCE_RECORD_PREFIX.length) : null;
  const source = code ? sources?.find(candidate => candidate.code === code) : undefined;
  return {
    items,
    unchecked,
    sourceSheet: source && failures ? {
      source,
      failures: failures.kind === "ok" ? { kind: "ok", value: failures.value.items.filter(item => item.source.toUpperCase() === code) } : failures,
    } : null,
    conflictSheet: target && conflictRecord ? { key: record!, kind: target.kind, date: target.date, product: target.kind === "product" ? target.product : null, record: conflictRecord } : null,
  };
}
