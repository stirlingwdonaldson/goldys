import type { SearchParams } from "nuqs/server";
import { ConflictSheet, type ConflictSheetView } from "@/components/data/conflict-sheet";
import { ConflictTable } from "@/components/data/conflict-table";
import { RuleList } from "@/components/data/rule-list";
import { SectionCard } from "@/components/layout/section-card";
import { Notice, type NoticeTone } from "@/components/states/notice";
import type { SectionStatus } from "@/components/states/section-status";
import { RecordTabs } from "@/components/tables/record-tabs";
import { PageHeader } from "@/components/templates/page-header";
import type { DataPage, ReconciliationException } from "@/lib/api/types";
import { conflictRow, CONFLICTS_PAGE_SIZE, figureOf, loadConflicts, ruleLine, type ConflictSheetModel } from "@/lib/data/conflicts";
import { formatWhen } from "@/lib/data/sources";
import { getApi } from "@/lib/api/server";
import { formatValue } from "@/lib/format";
import { navItemFor } from "@/lib/nav";
import type { Loaded } from "@/lib/sales/sales";
import { loadConflictsState, withConflictsState, type ConflictTab, type DecisionResult } from "@/lib/url-state/data";
import { loadUrlState } from "@/lib/url-state/parsers";
import { dayLabel, venueToday } from "@/lib/url-state/period";

const RESULT: Record<DecisionResult, { tone: NoticeTone; text: string }> = {
  saved: { tone: "good", text: "Saved. Your reports now use that figure." },
  denied: { tone: "bad", text: "You can't decide this figure. An owner can give you access." },
  failed: { tone: "bad", text: "Your choice wasn't saved. Try again." },
  invalid: { tone: "bad", text: "Pick the figure to use, then save." },
};

function statusOf<T>(loaded: Loaded<T>, what: string): SectionStatus {
  if (loaded.kind === "denied") return { kind: "denied", what };
  if (loaded.kind === "error") return { kind: "error", what };
  return { kind: "ready" };
}

function sheetView(sheet: ConflictSheetModel, when: (iso: string) => string, returnTo: string): ConflictSheetView {
  const title = sheet.kind === "daily" ? `Sales, ${dayLabel(sheet.date)}` : `${sheet.product}, ${dayLabel(sheet.date)}`;
  const form = { action: "/data/conflicts/decide", returnTo, date: sheet.date, product: sheet.product, field: "daily_sales" };
  if (sheet.record.kind !== "ok") return { title, description: "", kind: sheet.kind, status: sheet.record, figures: [], decided: null, form };
  const field = sheet.record.value.fields[0];
  const figures = (field?.sources ?? []).map(figureOf);
  const decidedSource = field?.overridden ? field.authoritativeSource : null;
  const priced = figures.filter(figure => figure.amount !== null).sort((a, b) => b.amount! - a.amount!);
  const gap = priced.length === figures.length && priced.length > 1 ? priced[0].amount! - priced.at(-1)!.amount! : null;
  const missing = figures.filter(figure => !figure.present).map(figure => figure.name);
  return {
    title,
    kind: sheet.kind,
    status: { kind: "ok" },
    description: missing.length ? `${missing.join(" and ")} has no figure for this.`
      : gap !== null ? `${priced.at(-1)!.name} is ${formatValue(gap, "currency", { cents: true })} lower than ${priced[0].name}.` : "The sources disagree on this figure.",
    figures,
    decided: decidedSource ? {
      name: figures.find(figure => figure.source === decidedSource)?.name ?? decidedSource,
      by: field.overrideActor ?? null,
      when: field.overrideAt ? when(field.overrideAt) : null,
      reason: field.overrideReason ?? null,
    } : null,
    form: { ...form, field: field?.name ?? form.field },
  };
}

export default async function ConflictsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [state, local] = await Promise.all([loadUrlState(searchParams), loadConflictsState(searchParams)]);
  const today = venueToday();
  const page = Math.max(1, local.page);
  const model = await loadConflicts(await getApi(), local.tab, page, local.record);
  const when = (iso: string) => formatWhen(iso, today);
  const base = { ...state, tab: local.tab, page: null, record: null, saved: null };
  const hrefFor = (patch: { tab?: ConflictTab; page?: number }) => withConflictsState("/data/conflicts", { ...base, ...patch });
  const count = (loaded: Loaded<DataPage<ReconciliationException>>) => loaded.kind === "ok" ? loaded.value.total : null;
  const tabs = [
    { value: "daily", label: "Daily sales", href: hrefFor({ tab: "daily" }), count: count(model.daily) },
    { value: "products", label: "Items sold", href: hrefFor({ tab: "products" }), count: count(model.products) },
    { value: "rules", label: "Rules", href: hrefFor({ tab: "rules" }) },
  ];
  const result = local.saved ? RESULT[local.saved] : null;
  const recompute = model.recompute?.kind === "ok" ? model.recompute.value.state : null;

  const exceptions = (kind: "daily" | "product", loaded: Loaded<DataPage<ReconciliationException>>, empty: string) => {
    if (loaded.kind !== "ok" || !loaded.value.total) return { status: loaded.kind === "ok" ? { kind: "empty", message: empty } as SectionStatus : statusOf(loaded, "conflicts"), content: null };
    const { total } = loaded.value;
    const first = (page - 1) * CONFLICTS_PAGE_SIZE + 1;
    const pagination = total > CONFLICTS_PAGE_SIZE ? {
      summary: `${first}–${Math.min(total, page * CONFLICTS_PAGE_SIZE)} of ${total}`,
      previousHref: page > 1 ? hrefFor({ page: page - 1 }) : null,
      nextHref: page * CONFLICTS_PAGE_SIZE < total ? hrefFor({ page: page + 1 }) : null,
    } : undefined;
    return { status: { kind: "ready" } as SectionStatus, content: <ConflictTable kind={kind} rows={loaded.value.items.map(row => conflictRow(kind, row))} pagination={pagination} /> };
  };

  const card = (() => {
    if (local.tab === "rules") {
      const rules = model.rules ?? { kind: "error" as const };
      return (
        <SectionCard title="Rules" description="How Goldy's picks a figure when sources disagree. Changing a rule is done in the current app for now."
          status={rules.kind === "ok" && !rules.value.length ? { kind: "empty", message: "No rules set, so every disagreement is listed here" } : statusOf(rules, "rules")}>
          {rules.kind === "ok" ? <RuleList rules={rules.value.map(rule => ({ ...ruleLine(rule), changed: when(rule.updatedAt) }))} /> : null}
        </SectionCard>
      );
    }
    if (local.tab === "products") {
      const view = exceptions("product", model.products, "Every item's sales agree across sources");
      return <SectionCard title="Items sold" description="These change top sellers and category mix." status={view.status} flush>{view.content}</SectionCard>;
    }
    const view = exceptions("daily", model.daily, "Every day's sales agree across sources");
    return <SectionCard title="Daily sales" description="These change Net sales. Choose which source's figure to use." status={view.status} flush>{view.content}</SectionCard>;
  })();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={navItemFor("/data/conflicts")!.label} />
      {result ? <Notice tone={result.tone}>{result.text}</Notice> : null}
      {recompute === "recomputing" ? <Notice tone="info">A rule change is still being applied. Figures may move until it finishes.</Notice> : null}
      {recompute === "failed" ? <Notice tone="bad">A rule change didn&apos;t finish applying, so some figures may still follow the old rule.</Notice> : null}
      <RecordTabs tabs={tabs} value={local.tab} label="Conflicts and rules" />
      {card}
      <ConflictSheet view={model.sheet ? sheetView(model.sheet, when, withConflictsState("/data/conflicts", { ...state, tab: local.tab, page: local.page, record: local.record })) : null} />
    </div>
  );
}
