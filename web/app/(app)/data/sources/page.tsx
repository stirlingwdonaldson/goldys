import type { SearchParams } from "nuqs/server";
import { IssueList, type Issue } from "@/components/data/issue-list";
import { SourceList } from "@/components/data/source-list";
import { SourceSheet } from "@/components/data/source-sheet";
import { SectionCard } from "@/components/layout/section-card";
import { Notice } from "@/components/states/notice";
import type { SectionStatus } from "@/components/states/section-status";
import { PageHeader } from "@/components/templates/page-header";
import { getApi } from "@/lib/api/server";
import { sourceSheetView } from "@/lib/data/sheets";
import { errorsText, INVOICE_FILE_SOURCE, loadSourceRuns, runDetail, sourceHistoryView, waitingRuns } from "@/lib/data/source-runs";
import { formatWhen, loadSources, SOURCE_RECORD_PREFIX, sourceIssues, type SourceState } from "@/lib/data/sources";
import { navItemFor } from "@/lib/nav";
import { loadSourcesState, withSourcesState, type RetryResult, type SourceResult } from "@/lib/url-state/data";
import { loadUrlState } from "@/lib/url-state/parsers";
import { venueToday } from "@/lib/url-state/period";

const TONE: Record<Exclude<SourceState, "ok">, Issue["tone"]> = { signIn: "bad", failing: "bad", gaps: "bad", held: "caution", late: "caution", nothing: "info" };

const RESULT: Record<SourceResult, { tone: "good" | "bad"; text: string }> = {
  started: { tone: "good", text: "Fetch started. Check back in a few minutes." },
  denied: { tone: "bad", text: "You can't start a fetch. An owner can give you access." },
  failed: { tone: "bad", text: "The fetch couldn't start. Try again in a minute." },
};

const RETRY: Record<RetryResult, { tone: "good" | "bad"; text: string }> = {
  checked: { tone: "good", text: "Invoice files checked. Any file that still can't be matched stays held." },
  denied: { tone: "bad", text: "You can't retry invoice files. An owner can give you access." },
  failed: { tone: "bad", text: "The invoice files couldn't be checked. Try again in a minute." },
};

export default async function SourcesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [state, local] = await Promise.all([loadUrlState(searchParams), loadSourcesState(searchParams)]);
  const today = venueToday();
  const api = await getApi();
  const model = await loadSources(api, today, local.record);
  const runs = model.sheet ? await loadSourceRuns(api, model.sheet.source.code, local.runid) : null;
  const when = (iso: string) => formatWhen(iso, today);
  const hrefFor = (code: string) => withSourcesState("/data/sources", { ...state, record: `${SOURCE_RECORD_PREFIX}${code}` });
  const status: SectionStatus = model.sources.kind === "denied" ? { kind: "denied", what: "sources" }
    : model.sources.kind === "error" ? { kind: "error", what: "sources" } : { kind: "ready" };
  const sources = model.sources.kind === "ok" ? model.sources.value : [];
  const issues: Issue[] = sourceIssues(sources, when).map(issue => ({
    id: `${issue.source}:${issue.state}`, tone: TONE[issue.state], title: issue.title, detail: issue.detail, href: hrefFor(issue.source),
  }));
  const result = local.run ? RESULT[local.run] : local.retry ? RETRY[local.retry] : null;
  const sheetHref = withSourcesState("/data/sources", { ...state, record: local.record });
  const fetching = model.sheet?.source.connectors.some(connector => connector.status === "running") ?? false;
  const sheetResult = local.run === "started" && !fetching ? { tone: "info" as const, text: "No fetch is running now. The latest run below shows how it went." } : result;
  const runHref = (runId: string) => withSourcesState("/data/sources", { ...state, record: local.record, runid: runId });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={navItemFor("/data/sources")!.label} />
      {result ? <Notice tone={result.tone}>{result.text}</Notice> : null}
      <SectionCard title="Affecting your figures" status={status}>
        <div className="flex flex-col gap-3">
          <IssueList label="Source problems" items={issues} empty="Every source has delivered for the last 4 weeks" />
          {model.completeness.kind !== "ok" ? (
            <Notice tone="caution">Couldn&apos;t check which days arrived, so missing, held and late days aren&apos;t listed.</Notice>
          ) : null}
        </div>
      </SectionCard>
      {sources.length ? (
        <SectionCard title="All sources">
          <SourceList hrefFor={hrefFor} sources={sources.map(source => ({ ...source, delivered: source.lastDelivered ? when(source.lastDelivered) : null }))} />
        </SectionCard>
      ) : null}
      <SourceSheet view={model.sheet && runs ? {
        ...sourceSheetView(model.sheet, when, sheetHref),
        history: runs.history.kind === "ok" ? { kind: "ok", value: sourceHistoryView(runs.history.value, when, runHref) } : runs.history,
        waiting: waitingRuns(model.sheet.source.connectors, when).map(item => ({ ...item, href: runHref(item.runId) })),
        retry: model.sheet.source.code === INVOICE_FILE_SOURCE ? { action: "/data/sources/retry-invoices", returnTo: sheetHref } : null,
        result: sheetResult,
        fetching,
        errors: errorsText(model.sheet.source.connectors),
        runDetail: runs.run ? {
          back: sheetHref,
          detail: runs.run.kind === "ok" ? { kind: "ok", value: runDetail(runs.run.value, when, runHref) } : runs.run,
        } : null,
      } : null} />
    </div>
  );
}
