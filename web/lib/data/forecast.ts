import type {
  BacktestRow,
  ForecastAccuracy,
  ForecastComparison,
  ForecastDiagnostics,
  ForecastDiagnosticsApi,
  ForecastMetric,
  ForecastRun,
  ReportingApi,
  WeekdayError,
} from "@/lib/api/types";
import { pickRuns } from "@/lib/plan/forecast";
import { load, type Loaded } from "@/lib/sales/sales";
import type { ForecastTab } from "@/lib/url-state/forecast";

export const HELD_OUT = "recursive-holdout-v1";

const RUN_ID = /^[\w-]{1,64}$/;

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export type BaselineVerdict = "beats" | "behind" | "unknown" | "fitted";

export interface AccuracyRow {
  key: string;
  set: string;
  modelMae: number | null;
  baselineMae: number | null;
  modelMape: number | null;
  baselineMape: number | null;
  days: number | null;
}

export interface ImportanceItem { feature: string; label: string; share: number }

export interface ComparisonSummary {
  mapePercent: number | null;
  mae: number | null;
  compared: number;
  awaiting: number;
}

export interface RunRow {
  id: string;
  createdAt: string;
  status: ForecastRun["status"];
  metric: string;
  historyTo: string;
  horizonDays: number;
  verdict: BaselineVerdict | null;
  selected: boolean;
  href: string;
}

export interface ForecastDiagnosticsModel {
  runs: Loaded<ForecastRun[]>;
  metrics: Loaded<ForecastMetric[]>;
  selected: Loaded<ForecastRun | null>;
  latestId: string | null;
  comparison: Loaded<ForecastComparison> | null;
}

export function isRunId(id: string | null): id is string {
  return id !== null && RUN_ID.test(id);
}

export function baselineVerdict(diagnostics: ForecastDiagnostics | null): BaselineVerdict | null {
  if (!diagnostics) return null;
  if (diagnostics.validationMethod !== HELD_OUT) return "fitted";
  if (diagnostics.beatsBaseline === true) return "beats";
  if (diagnostics.beatsBaseline === false) return "behind";
  return "unknown";
}

function accuracyRow(key: string, set: string, model: ForecastAccuracy | null | undefined, baseline: ForecastAccuracy | null | undefined): AccuracyRow {
  return {
    key,
    set,
    modelMae: model?.mae ?? null,
    baselineMae: baseline?.mae ?? null,
    modelMape: model?.mape ?? null,
    baselineMape: baseline?.mape ?? null,
    days: model?.n ?? baseline?.n ?? null,
  };
}

export function accuracyRows(diagnostics: ForecastDiagnostics): AccuracyRow[] {
  return [
    accuracyRow("holdout", "Held-out weeks", diagnostics.holdoutNetXgboost, diagnostics.holdoutNetBaseline),
    accuracyRow("cv", "Cross-validation", diagnostics.cvNetXgboost, diagnostics.cvNetBaseline),
  ];
}

export function featureLabel(feature: string): string {
  const words = feature.replace(/_/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : feature;
}

export function importanceItems(diagnostics: ForecastDiagnostics): { items: ImportanceItem[]; unscored: string[] } {
  const rows = (diagnostics.importance ?? []).filter((row): row is { feature: string; importance: number | null } => Boolean(row.feature));
  const scored = rows.filter((row): row is { feature: string; importance: number } => row.importance !== null && Number.isFinite(row.importance));
  const total = scored.reduce((sum, row) => sum + row.importance, 0);
  return {
    items: scored
      .toSorted((a, b) => b.importance - a.importance)
      .map(row => ({ feature: row.feature, label: featureLabel(row.feature), share: total > 0 ? (row.importance / total) * 100 : 0 })),
    unscored: rows.filter(row => row.importance === null || !Number.isFinite(row.importance)).map(row => featureLabel(row.feature)),
  };
}

export function residual(row: BacktestRow): number | null {
  if (row.error !== null) return row.error;
  return row.actualNet !== null && row.predictedNet !== null ? row.actualNet - row.predictedNet : null;
}

export function datedRows(rows: readonly BacktestRow[] | null | undefined): (BacktestRow & { date: string })[] {
  return (rows ?? [])
    .filter((row): row is BacktestRow & { date: string } => row.date !== null)
    .toSorted((a, b) => a.date.localeCompare(b.date));
}

export function weekdayRows(rows: readonly WeekdayError[] | null | undefined): (WeekdayError & { day: string })[] {
  const order = (day: string) => {
    const index = WEEKDAYS.indexOf(day);
    return index === -1 ? WEEKDAYS.length : index;
  };
  return (rows ?? [])
    .filter((row): row is WeekdayError & { day: string } => row.day !== null)
    .toSorted((a, b) => order(a.day) - order(b.day));
}

export function comparisonSummary(comparison: ForecastComparison): ComparisonSummary {
  const compared = comparison.points.filter(point => point.actual !== null).length;
  return {
    mapePercent: comparison.mape === null ? null : comparison.mape * 100,
    mae: comparison.mae,
    compared,
    awaiting: comparison.points.length - compared,
  };
}

export function metricName(metrics: Loaded<ForecastMetric[]>, metric: string): string {
  if (metrics.kind === "ok") {
    const found = metrics.value.find(candidate => candidate.metric === metric);
    if (found) return found.name;
  }
  return metric;
}

export function runRows(runs: readonly ForecastRun[], metrics: Loaded<ForecastMetric[]>, selectedId: string | null, hrefFor: (id: string) => string): RunRow[] {
  return runs
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(run => ({
      id: run.id,
      createdAt: run.createdAt,
      status: run.status,
      metric: metricName(metrics, run.targetMetric),
      historyTo: run.historyTo,
      horizonDays: run.horizonDays,
      verdict: run.status === "SUCCEEDED" ? baselineVerdict(run.diagnostics) : null,
      selected: run.id === selectedId,
      href: hrefFor(run.id),
    }));
}

export async function loadForecastDiagnostics(
  api: Pick<ReportingApi, "listForecastRuns"> & ForecastDiagnosticsApi,
  tab: ForecastTab,
  requested: string | null,
): Promise<ForecastDiagnosticsModel> {
  const [runs, metrics, requestedRun] = await Promise.all([
    load(api.listForecastRuns()),
    load(api.listForecastMetrics()),
    isRunId(requested) ? load(api.getForecastRun(requested)) : Promise.resolve(null),
  ]);
  const latest = runs.kind === "ok" ? pickRuns(runs.value).shown : null;
  const selected: Loaded<ForecastRun | null> = requestedRun ?? (runs.kind === "ok" ? { kind: "ok", value: latest } : runs);
  const run = selected.kind === "ok" ? selected.value : null;
  const comparison = tab === "accuracy" && run?.status === "SUCCEEDED" ? await load(api.getForecastComparison(run.id)) : null;
  return { runs, metrics, selected, latestId: latest?.id ?? null, comparison };
}
