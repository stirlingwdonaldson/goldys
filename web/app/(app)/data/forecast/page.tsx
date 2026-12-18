import Link from "next/link";
import type { SearchParams } from "nuqs/server";
import { RankedList } from "@/components/charts/ranked-list";
import { BacktestChart, ComparisonChart, ResidualChart, WeekdayErrorChart } from "@/components/forecast/forecast-charts";
import { AccuracyTable, ComparisonTable, ForecastRunTable, WeekdayErrorTable, WorstMissesTable } from "@/components/forecast/forecast-tables";
import { SectionCard } from "@/components/layout/section-card";
import { MetricGrid } from "@/components/metrics/metric-grid";
import { MetricTile } from "@/components/metrics/metric-tile";
import { Notice, type NoticeTone } from "@/components/states/notice";
import type { SectionStatus } from "@/components/states/section-status";
import { RecordTabs } from "@/components/tables/record-tabs";
import { PageHeader } from "@/components/templates/page-header";
import { getApi } from "@/lib/api/server";
import type { ForecastComparison, ForecastDiagnostics, ForecastRun } from "@/lib/api/types";
import {
  accuracyRows,
  baselineVerdict,
  comparisonSummary,
  datedRows,
  HELD_OUT,
  importanceItems,
  isRunId,
  loadForecastDiagnostics,
  metricName,
  runRows,
  weekdayRows,
  type BaselineVerdict,
  type ForecastDiagnosticsModel,
} from "@/lib/data/forecast";
import type { Loaded } from "@/lib/sales/sales";
import { formatValue } from "@/lib/format";
import { navItemFor } from "@/lib/nav";
import { FORECAST_RUN_KEY, loadForecastDiagnosticsState, withForecastDiagnosticsState, type ForecastTab } from "@/lib/url-state/forecast";
import { loadUrlState } from "@/lib/url-state/parsers";
import { formatDay, venueToday } from "@/lib/url-state/period";

const PATH = "/data/forecast";

const VERDICT: Record<BaselineVerdict, { tone: NoticeTone; text: string }> = {
  beats: { tone: "good", text: "The model beats a simple baseline on weeks it wasn't trained on." },
  behind: { tone: "caution", text: "The model doesn't beat a simple baseline on weeks it wasn't trained on, so treat this forecast as rough." },
  unknown: { tone: "caution", text: "Couldn't tell whether the model beats a simple baseline: the check didn't report a result." },
  fitted: { tone: "caution", text: "This run was scored on the days it was trained on, so these figures don't show how well it forecasts. A newer run checks it on held-out weeks." },
};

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
  if (run.status === "FAILED") return <Notice tone="bad">This run failed{run.errorMessage ? `: ${run.errorMessage.replace(/\.+$/, "")}` : ""}. It has no forecast or diagnostics.</Notice>;
  if (run.status !== "SUCCEEDED") return <Notice tone="info">This run is still being made. Its diagnostics appear when it&apos;s ready.</Notice>;
  return null;
}

function ModelTab({ diagnostics }: { diagnostics: ForecastDiagnostics }) {
  const verdict = VERDICT[baselineVerdict(diagnostics)!];
  const { items, unscored } = importanceItems(diagnostics);
  const warnings = diagnostics.warnings ?? [];
  const features = diagnostics.features ?? [];
  return (
    <div className="flex flex-col gap-4">
      <Notice tone={verdict.tone}>{verdict.text}</Notice>
      {warnings.map(warning => <Notice key={warning} tone="caution">{warning}</Notice>)}
      <SectionCard title="Model vs baseline" flush
        description="Average miss per day in net sales. The baseline is a simple seasonal guess from recent weeks. These scores come from a check model trained alongside the forecast; they don't score the headline forecast itself.">
        <AccuracyTable rows={accuracyRows(diagnostics)} />
      </SectionCard>
      <SectionCard title="What drives the forecast" description="How much each input moves the check model's predictions, as a share of the total."
        status={items.length ? undefined : { kind: "empty", message: "This run reported no feature importance" }}>
        <div className="flex flex-col gap-3">
          <RankedList caption="Feature importance" items={items.map(item => ({ key: item.feature, label: item.label, value: item.share, display: formatValue(item.share, "percent") }))} />
          {unscored.length ? <p className="text-xs text-muted-foreground">No score reported for {unscored.join(", ")}.</p> : null}
        </div>
      </SectionCard>
      <SectionCard title="About this model"
        status={features.length || diagnostics.trainedRows != null ? undefined : { kind: "empty", message: "This run didn't describe its model" }}>
        <div className="@container">
        <dl className="grid gap-x-6 gap-y-2 text-sm @md:grid-cols-[max-content_1fr]">
          <dt className="text-muted-foreground">Days trained on</dt>
          <dd>{diagnostics.trainedRows == null ? "Not reported" : formatValue(diagnostics.trainedRows, "count")}</dd>
          <dt className="text-muted-foreground">Inputs</dt>
          <dd>{features.length ? features.map(feature => feature.replace(/_/g, " ")).join(", ") : "Not reported"}</dd>
        </dl>
        </div>
      </SectionCard>
    </div>
  );
}

function BacktestTab({ diagnostics }: { diagnostics: ForecastDiagnostics }) {
  const backtest = diagnostics.backtest;
  if (!backtest) return <SectionCard title="Backtest" status={{ kind: "empty", message: "This run has no backtest" }}>{null}</SectionCard>;
  const rows = datedRows(backtest.rows);
  const weekdays = weekdayRows(backtest.byWeekday);
  const worst = backtest.worstDays ?? [];
  const description = diagnostics.validationMethod === HELD_OUT
    ? "Each day is predicted using only the sales known before it, so this shows how the model does on days it hasn't seen."
    : "These predictions are for days the model was trained on, so they flatter it.";
  return (
    <div className="flex flex-col gap-4">
      <BacktestChart rows={rows} description={description} />
      <ResidualChart rows={rows} mean={backtest.residualMean} spread={backtest.residualStd} />
      <WeekdayErrorChart rows={weekdays} />
      {weekdays.length ? <SectionCard title="By weekday" flush><WeekdayErrorTable rows={weekdays} /></SectionCard> : null}
      <SectionCard title="Worst misses" flush status={worst.length ? undefined : { kind: "empty", message: "No misses reported for this run" }}>
        <WorstMissesTable rows={worst} />
      </SectionCard>
    </div>
  );
}

function AccuracyTab({ comparison }: { comparison: Loaded<ForecastComparison> }) {
  if (comparison.kind !== "ok") return <SectionCard title="Accuracy against actuals" status={statusOf(comparison, "the comparison with actuals")}>{null}</SectionCard>;
  const summary = comparisonSummary(comparison.value);
  const noActuals = "No forecast day has an actual yet";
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
      <SectionCard title="Runs" description="Every forecast made, newest first. Open one to see its model, backtest and accuracy." flush
        status={model.runs.kind === "ok" && !model.runs.value.length ? { kind: "empty", message: "No forecast has been made yet" } : statusOf(model.runs, "forecast runs")}>
        {model.runs.kind === "ok" ? <ForecastRunTable rows={runRows(model.runs.value, model.metrics, run?.id ?? null, hrefFor)} /> : null}
      </SectionCard>
    );
  }
  const title = tab === "model" ? "Model" : tab === "backtest" ? "Backtest" : "Accuracy against actuals";
  if (model.selected.kind !== "ok") return <SectionCard title={title} status={statusOf(model.selected, "this forecast run")}>{null}</SectionCard>;
  if (!run) return <SectionCard title={title} status={{ kind: "empty", message: "No forecast has been made yet. Update it from Plan › Forecast." }}>{null}</SectionCard>;
  if (run.status !== "SUCCEEDED") return <SectionCard title={title} status={{ kind: "empty", message: "This run has no results" }}>{null}</SectionCard>;
  if (tab === "accuracy") return model.comparison ? <AccuracyTab comparison={model.comparison} /> : null;
  if (!run.diagnostics) return <SectionCard title={title} status={{ kind: "empty", message: "This run didn't report model diagnostics" }}>{null}</SectionCard>;
  return tab === "model" ? <ModelTab diagnostics={run.diagnostics} /> : <BacktestTab diagnostics={run.diagnostics} />;
}

export default async function ForecastDiagnosticsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [state, local] = await Promise.all([loadUrlState(searchParams), loadForecastDiagnosticsState(searchParams)]);
  const requested = local[FORECAST_RUN_KEY];
  const model = await loadForecastDiagnostics(await getApi(), local.tab, requested);
  const run = model.selected.kind === "ok" ? model.selected.value : null;
  const href = (patch: { tab?: ForecastTab; forecast?: string | null }) =>
    withForecastDiagnosticsState(PATH, { ...state, tab: local.tab, [FORECAST_RUN_KEY]: requested, ...patch });
  const tabs = [
    { value: "model", label: "Model", href: href({ tab: "model" }) },
    { value: "backtest", label: "Backtest", href: href({ tab: "backtest" }) },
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
      <RecordTabs tabs={tabs} value={local.tab} label="Forecast diagnostics" />
      <TabBody tab={local.tab} run={run} model={model} hrefFor={id => href({ tab: "model", [FORECAST_RUN_KEY]: id })} />
    </div>
  );
}
