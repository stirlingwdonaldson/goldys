import type { SearchParams } from "nuqs/server";
import { ConflictSheet } from "@/components/data/conflict-sheet";
import { ConflictTable } from "@/components/data/conflict-table";
import { RuleList } from "@/components/data/rule-list";
import { SectionCard } from "@/components/layout/section-card";
import { Notice, type NoticeTone } from "@/components/states/notice";
import type { SectionStatus } from "@/components/states/section-status";
import { RecordTabs } from "@/components/tables/record-tabs";
import { PageHeader } from "@/components/templates/page-header";
import type { DataPage, ReconciliationException } from "@/lib/api/types";
import { conflictRow, CONFLICTS_PAGE_SIZE, loadConflicts, ruleLine } from "@/lib/data/conflicts";
import { conflictSheetView } from "@/lib/data/sheets";
import { formatWhen } from "@/lib/data/sources";
import { getApi } from "@/lib/api/server";
import { navItemFor } from "@/lib/nav";
import type { Loaded } from "@/lib/sales/sales";
import { loadConflictsState, withConflictsState, type ConflictTab, type DecisionResult } from "@/lib/url-state/data";
import { loadUrlState } from "@/lib/url-state/parsers";
import { venueToday } from "@/lib/url-state/period";

const RESULT: Record<DecisionResult, { tone: NoticeTone; text: string }> = {
  saved: { tone: "good", text: "Saved. Your reports now use that figure." },
  global: { tone: "good", text: "Saved as a global rule. Your reports use that source every day, and differences are no longer flagged." },
  denied: { tone: "bad", text: "You can't decide this figure. An owner can give you access." },
  failed: { tone: "bad", text: "Your choice wasn't saved. Try again." },
  invalid: { tone: "bad", text: "Pick the figure to use, then save." },
};

function statusOf<T>(loaded: Loaded<T>, what: string): SectionStatus {
  if (loaded.kind === "denied") return { kind: "denied", what };
  if (loaded.kind === "error") return { kind: "error", what };
  return { kind: "ready" };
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
        <SectionCard title="Rules" description="How Goldy's picks a figure when sources disagree. Choose “Make this a global rule” on a conflict to set one. Other changes are done in the current app for now."
          status={rules.kind === "ok" && !rules.value.length ? { kind: "empty", message: "No rules set, so every disagreement is listed here" } : statusOf(rules, "rules")}>
          {rules.kind === "ok" ? <RuleList rules={rules.value.map(rule => ({ ...ruleLine(rule), changed: when(rule.updatedAt) }))} /> : null}
        </SectionCard>
      );
    }
    if (local.tab === "products") {
      const view = exceptions("product", model.products, "No item's sales need a decision");
      return <SectionCard title="Items sold" description="These change top sellers and category mix." status={view.status} flush>{view.content}</SectionCard>;
    }
    const view = exceptions("daily", model.daily, "No day's sales need a decision");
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
      <ConflictSheet view={model.sheet ? conflictSheetView(model.sheet, when, withConflictsState("/data/conflicts", { ...state, tab: local.tab, page: local.page, record: local.record })) : null} />
    </div>
  );
}
