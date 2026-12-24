import type {
  ForecastAccuracy,
  ForecastAccuracyBand,
  ForecastComparison,
  ForecastDiagnosticsApi,
  ForecastMetric,
  ForecastRun,
  ForecastScore,
  ReportingApi,
} from "@/lib/api/types";
import { pickRuns } from "@/lib/plan/forecast";
import { load, type Loaded } from "@/lib/sales/sales";
import type { ForecastTab } from "@/lib/url-state/forecast";

const RUN_ID = /^[\w-]{1,64}$/;

export interface AccuracyRow {
  key: string;
  ahead: string;
  days: number;
  liveMiss: number | null;
  trialMiss: number | null;
  liveWithin2000: number | null;
  trialWithin2000: number | null;
}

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
  selected: boolean;
  href: string;
}

export interface ForecastDiagnosticsModel {
  runs: Loaded<ForecastRun[]>;
  metrics: Loaded<ForecastMetric[]>;
  selected: Loaded<ForecastRun | null>;
  latestId: string | null;
  comparison: Loaded<ForecastComparison> | null;
  accuracy: Loaded<ForecastAccuracy> | null;
}

export function isRunId(id: string | null): id is string {
  return id !== null && RUN_ID.test(id);
}

function withinPercent(band: ForecastAccuracyBand, score: ForecastScore | null): number | null {
  return score && band.days ? (score.within2000 / band.days) * 100 : null;
}

export function accuracyRows(accuracy: ForecastAccuracy): AccuracyRow[] {
  return accuracy.bands.filter(band => band.days > 0).map(band => ({
    key: `${band.fromDay}`,
    ahead: `${band.fromDay} to ${band.toDay} days`,
    days: band.days,
    liveMiss: band.live?.averageMiss ?? null,
    trialMiss: band.trial?.averageMiss ?? null,
    liveWithin2000: withinPercent(band, band.live),
    trialWithin2000: withinPercent(band, band.trial),
  }));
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
  const [comparison, accuracy] = await Promise.all([
    tab === "accuracy" && run?.status === "SUCCEEDED" ? load(api.getForecastComparison(run.id)) : null,
    tab === "accuracy" ? load(api.getForecastAccuracy()) : null,
  ]);
  return { runs, metrics, selected, latestId: latest?.id ?? null, comparison, accuracy };
}
