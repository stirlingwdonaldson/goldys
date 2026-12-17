import type { SearchParams } from "nuqs/server";
import { IssueList, type Issue } from "@/components/data/issue-list";
import { SourceList } from "@/components/data/source-list";
import { SourceSheet, type SourceSheetView } from "@/components/data/source-sheet";
import { SectionCard } from "@/components/layout/section-card";
import { Notice } from "@/components/states/notice";
import type { SectionStatus } from "@/components/states/section-status";
import { PageHeader } from "@/components/templates/page-header";
import { getApi } from "@/lib/api/server";
import { failureWords, formatWhen, loadSources, SOURCE_RECORD_PREFIX, sourceIssues, type SourceSheetModel, type SourceState } from "@/lib/data/sources";
import { navItemFor } from "@/lib/nav";
import { loadSourcesState, withSourcesState, type SourceResult } from "@/lib/url-state/data";
import { loadUrlState } from "@/lib/url-state/parsers";
import { dayLabel, venueToday } from "@/lib/url-state/period";

const TONE: Record<Exclude<SourceState, "ok">, Issue["tone"]> = { failing: "bad", gaps: "bad", held: "caution", nothing: "info" };

const RESULT: Record<SourceResult, { tone: "good" | "bad"; text: string }> = {
  started: { tone: "good", text: "Fetch started. Check back in a few minutes." },
  denied: { tone: "bad", text: "You can't start a fetch. An owner can give you access." },
  failed: { tone: "bad", text: "The fetch couldn't start. Try again in a minute." },
};

function sheetView(model: SourceSheetModel, when: (iso: string) => string, returnTo: string): SourceSheetView {
  const { source } = model;
  return {
    name: source.name,
    state: source.state,
    feeds: source.feeds,
    affects: source.affects,
    delivered: source.lastDelivered ? when(source.lastDelivered) : null,
    missingDays: source.missingDays.map(dayLabel),
    problems: source.connectors.filter(connector => connector.failure && (connector.status === "failed" || connector.status === "partial")).map(connector => ({
      id: connector.connectorName,
      what: failureWords(connector.failure!.type),
      message: connector.failure!.message,
      when: connector.failure!.at ? `Last tried ${when(connector.failure!.at)}` : null,
    })),
    failures: model.failures.kind === "ok"
      ? { kind: "ok", value: model.failures.value.map(failure => ({ id: failure.runId, when: when(failure.failureAt), what: failureWords(failure.failureType), affected: failure.failureScopeCount })) }
      : model.failures,
    technical: source.connectors.map(connector => ({
      id: connector.connectorName,
      connector: connector.connectorName,
      status: connector.status,
      lastRun: connector.lastRunAt ? when(connector.lastRunAt) : null,
      runId: connector.evidence?.runId ?? null,
      error: connector.failure?.stackTrace ?? connector.failure?.message ?? null,
    })),
    run: source.runnable ? { action: "/data/sources/run", returnTo, source: source.code } : null,
  };
}

export default async function SourcesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [state, local] = await Promise.all([loadUrlState(searchParams), loadSourcesState(searchParams)]);
  const today = venueToday();
  const model = await loadSources(await getApi(), today, local.record);
  const when = (iso: string) => formatWhen(iso, today);
  const hrefFor = (code: string) => withSourcesState("/data/sources", { ...state, record: `${SOURCE_RECORD_PREFIX}${code}` });
  const status: SectionStatus = model.sources.kind === "denied" ? { kind: "denied", what: "sources" }
    : model.sources.kind === "error" ? { kind: "error", what: "sources" } : { kind: "ready" };
  const sources = model.sources.kind === "ok" ? model.sources.value : [];
  const issues: Issue[] = sourceIssues(sources, when).map(issue => ({
    id: `${issue.source}:${issue.state}`, tone: TONE[issue.state], title: issue.title, detail: issue.detail, href: hrefFor(issue.source),
  }));
  const result = local.run ? RESULT[local.run] : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={navItemFor("/data/sources")!.label} />
      {result ? <Notice tone={result.tone}>{result.text}</Notice> : null}
      <SectionCard title="Affecting your figures" status={status}>
        <div className="flex flex-col gap-3">
          <IssueList label="Source problems" items={issues} empty="Every source has delivered for the last 4 weeks" />
          {model.completeness.kind !== "ok" ? (
            <Notice tone="caution">Couldn&apos;t check which days arrived, so missing days aren&apos;t listed.</Notice>
          ) : null}
        </div>
      </SectionCard>
      {sources.length ? (
        <SectionCard title="All sources">
          <SourceList hrefFor={hrefFor} sources={sources.map(source => ({ ...source, delivered: source.lastDelivered ? when(source.lastDelivered) : null }))} />
        </SectionCard>
      ) : null}
      <SourceSheet view={model.sheet ? sheetView(model.sheet, when, withSourcesState("/data/sources", { ...state, record: local.record })) : null} />
    </div>
  );
}
