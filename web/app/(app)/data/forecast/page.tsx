import Link from "next/link";
import type { SearchParams } from "nuqs/server";
import { ComparisonChart } from "@/components/forecast/forecast-charts";
import { AccuracyTable, ComparisonTable, ForecastRunTable } from "@/components/forecast/forecast-tables";
import { SectionCard } from "@/components/layout/section-card";
import { MetricGrid } from "@/components/metrics/metric-grid";
import { MetricTile } from "@/components/metrics/metric-tile";
import { Notice } from "@/components/states/notice";
import type { SectionStatus } from "@/components/states/section-status";
import { RecordTabs } from "@/components/tables/record-tabs";
import { PageHeader } from "@/components/templates/page-header";
import { getApi } from "@/lib/api/server";
import type { ForecastAccuracy, ForecastComparison, ForecastRun } from "@/lib/api/types";
import {
  accuracyRows,
  comparisonSummary,
  isRunId,
  loadForecastDiagnostics,
  metricName,
  runRows,
  type ForecastDiagnosticsModel,
} from "@/lib/data/forecast";
import type { Loaded } from "@/lib/sales/sales";
import { formatValue } from "@/lib/format";
import { navItemFor } from "@/lib/nav";
import { FORECAST_RUN_KEY, loadForecastDiagnosticsState, withForecastDiagnosticsState, type ForecastTab } from "@/lib/url-state/forecast";
import { loadUrlState } from "@/lib/url-state/parsers";
import { formatDay, venueToday } from "@/lib/url-state/period";

const PATH = "/data/forecast";

function statusOf<T>(loaded: Loaded<T>, what: string): SectionStatus {
  if (loaded.kind === "denied") return { kind: "denied", what };
  if (loaded.kind === "error") return { kind: "error", what };
  return { kind: "ready" };
}

function madeOn(run: ForecastRun): string {
  return formatDay(venueToday(new Date(run.createdAt)), true);
}

function RunLine({ run, model, latestHref }: { run: ForecastRun; model: ForecastDiagnosticsModel; latestHref: string | null }) {
  const what = metricName(model.metrics, run.targetMetric);
  return (
    <p className="text-sm text-muted-foreground">
      {what} forecast made {madeOn(run)} from sales up to {formatDay(run.historyTo, true)}, {formatValue(run.horizonDays, "count")} days ahead
      {run.modelVersion ? ` · ${run.modelVersion}` : ""}.
      {latestHref ? <> This is an older run. <Link href={latestHref} scroll={false} className="text-foreground underline underline-offset-4">Show the latest</Link></> : null}
    </p>
  );
}

function RunState({ run }: { run: ForecastRun }) {
  if (run.status === "FAILED") return <Notice tone="bad">This run failed{run.errorMessage ? `: ${run.errorMessage.replace(/\.+$/, "")}` : ""}. It has no forecast.</Notice>;
  if (run.status !== "SUCCEEDED") return <Notice tone="info">This run is still being made. It appears when it&apos;s ready.</Notice>;
  return null;
}

function TrialCard({ accuracy }: { accuracy: Loaded<ForecastAccuracy> }) {
  const rows = accuracy.kind === "ok" ? accuracyRows(accuracy.value) : [];
  const period = accuracy.kind === "ok" && accuracy.value.from && accuracy.value.to
    ? ` Days from ${formatDay(accuracy.value.from, false)} to ${formatDay(accuracy.value.to, false)}.` : "";
  return (
    <SectionCard title="Shown forecast and trial model" flush
      description={`A new model forecasts the same two weeks each morning, but isn't used anywhere yet. Both are scored on the same days.${period}`}
      status={accuracy.kind === "ok" && !rows.length ? { kind: "empty", message: "No day forecast by both models has an actual yet" } : statusOf(accuracy, "the trial results")}>
      <AccuracyTable rows={rows} />
    </SectionCard>
  );
}

function AccuracyTab({ comparison }: { comparison: Loaded<ForecastComparison> }) {
  if (comparison.kind !== "ok") return <SectionCard title="Accuracy against actuals" status={statusOf(comparison, "the comparison with actuals")}>{null}</SectionCard>;
  const summary = comparisonSummary(comparison.value);
  const noActuals = "No forecast day has an actual yet. Open an older run to see one scored.";
  return (
    <div className="flex flex-col gap-4">
      <MetricGrid>
        <MetricTile label="Average miss (%)" unit="percent" polarity="lowerIsBetter" qualification="MAPE"
          figure={summary.mapePercent === null ? { kind: "missing", reason: noActuals } : { kind: "value", value: summary.mapePercent }} />
        <MetricTile label="Average miss ($)" unit="currency" polarity="lowerIsBetter" qualification="MAE"
          figure={summary.mae === null ? { kind: "missing", reason: noActuals } : { kind: "value", value: summary.mae }} />
        <MetricTile label="Days compared" unit="count" polarity="neutral"
          figure={{ kind: "value", value: summary.compared }}
          note={summary.awaiting ? `${formatValue(summary.awaiting, "count")} more ${summary.awaiting === 1 ? "day has" : "days have"} no actual yet.` : undefined} />
      </MetricGrid>
      <ComparisonChart points={comparison.value.points} />
      <SectionCard title="Day by day" flush status={comparison.value.points.length ? undefined : { kind: "empty", message: "This run has no forecast days" }}>
        <ComparisonTable points={comparison.value.points} />
      </SectionCard>
    </div>
  );
}

function TabBody({ tab, run, model, hrefFor }: { tab: ForecastTab; run: ForecastRun | null; model: ForecastDiagnosticsModel; hrefFor: (id: string) => string }) {
  if (tab === "runs") {
    return (
      <SectionCard title="Runs" description="The 30 newest forecasts. Open one to see how it did against actual sales." flush
        status={model.runs.kind === "ok" && !model.runs.value.length ? { kind: "empty", message: "No forecast has been made yet" } : statusOf(model.runs, "forecast runs")}>
        {model.runs.kind === "ok" ? <ForecastRunTable rows={runRows(model.runs.value, model.metrics, run?.id ?? null, hrefFor)} /> : null}
      </SectionCard>
    );
  }
  const title = "Accuracy against actuals";
  if (model.selected.kind !== "ok") return <SectionCard title={title} status={statusOf(model.selected, "this forecast run")}>{null}</SectionCard>;
  if (!run) return <SectionCard title={title} status={{ kind: "empty", message: "No forecast has been made yet. Update it from Plan › Forecast." }}>{null}</SectionCard>;
  if (run.status !== "SUCCEEDED") return <SectionCard title={title} status={{ kind: "empty", message: "This run has no results" }}>{null}</SectionCard>;
  return model.comparison ? <AccuracyTab comparison={model.comparison} /> : null;
}

export default async function ForecastDiagnosticsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [state, local] = await Promise.all([loadUrlState(searchParams), loadForecastDiagnosticsState(searchParams)]);
  const requested = local[FORECAST_RUN_KEY];
  const model = await loadForecastDiagnostics(await getApi(), local.tab, requested);
  const run = model.selected.kind === "ok" ? model.selected.value : null;
  const href = (patch: { tab?: ForecastTab; forecast?: string | null }) =>
    withForecastDiagnosticsState(PATH, { ...state, tab: local.tab, [FORECAST_RUN_KEY]: requested, ...patch });
  const tabs = [
    { value: "accuracy", label: "Accuracy against actuals", href: href({ tab: "accuracy" }) },
    { value: "runs", label: "Runs", href: href({ tab: "runs" }) },
  ];
  const olderRun = run && model.latestId && run.id !== model.latestId;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={navItemFor(PATH)!.label} />
      <div className="flex flex-col gap-2 empty:hidden">
        {requested && !isRunId(requested) ? <Notice tone="caution">That forecast run link isn&apos;t valid, so the latest forecast is shown.</Notice> : null}
        {run ? <RunLine run={run} model={model} latestHref={olderRun ? href({ [FORECAST_RUN_KEY]: null }) : null} /> : null}
        {run ? <RunState run={run} /> : null}
        {isRunId(requested) && model.selected.kind !== "ok" ? (
          <p className="text-sm text-muted-foreground">
            <Link href={href({ [FORECAST_RUN_KEY]: null })} scroll={false} className="text-foreground underline underline-offset-4">Show the latest forecast</Link>
          </p>
        ) : null}
      </div>
      <RecordTabs tabs={tabs} value={local.tab} label="Forecast accuracy" />
      {model.accuracy ? <TrialCard accuracy={model.accuracy} /> : null}
      <TabBody tab={local.tab} run={run} model={model} hrefFor={id => href({ tab: "accuracy", [FORECAST_RUN_KEY]: id })} />
    </div>
  );
}
