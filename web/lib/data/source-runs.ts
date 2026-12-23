import type { ConnectorRunHistory, ConnectorStatus, DataApi, IngestionRunEvidence, RunHistoryRun, RunHistoryStatus } from "@/lib/api/types";
import { formatValue } from "@/lib/format";
import { load, type Loaded } from "@/lib/sales/sales";
import { failureWords } from "./sources";

export const RECENT_RUNS_SHOWN = 8;

export interface SourceDatasetSummary { dataset: string; label: string; records: number; observedRuns: number; lastDeliveredAt: string | null }

export interface SourceRunSummary {
  runs: number;
  success: number;
  partial: number;
  failed: number;
  noNewData: number;
  running: number;
  cleanRate: number | null;
  meanRunSeconds: number | null;
  meanFailureSeconds: number | null;
  datasets: SourceDatasetSummary[];
  recent: RunHistoryRun[];
  moreNotShown: boolean;
}

function weightedMean(pairs: { mean: number | null; weight: number }[]): number | null {
  const known = pairs.filter(pair => pair.mean !== null && pair.weight > 0);
  const weight = known.reduce((sum, pair) => sum + pair.weight, 0);
  return weight ? known.reduce((sum, pair) => sum + pair.mean! * pair.weight, 0) / weight : null;
}

export function summariseSourceRuns(history: ConnectorRunHistory, code: string): SourceRunSummary {
  const own = <T extends { source: string }>(rows: readonly T[]) => rows.filter(row => row.source.toUpperCase() === code);
  const connectors = own(history.connectors);
  const total = (pick: (row: (typeof connectors)[number]) => number) => connectors.reduce((sum, row) => sum + pick(row), 0);
  const runs = total(row => row.total);
  const running = total(row => row.running);
  const success = total(row => row.success);
  const noNewData = total(row => row.noNewData);
  const finished = runs - running;
  const byDataset = new Map<string, SourceDatasetSummary>();
  for (const row of own(history.datasets)) {
    const label = datasetLabel(row.dataset);
    const entry = byDataset.get(label) ?? { dataset: row.dataset, label, records: 0, observedRuns: 0, lastDeliveredAt: null };
    entry.records += row.records;
    entry.observedRuns += row.observedRuns;
    if (row.lastDeliveredAt && (!entry.lastDeliveredAt || row.lastDeliveredAt > entry.lastDeliveredAt)) entry.lastDeliveredAt = row.lastDeliveredAt;
    byDataset.set(label, entry);
  }
  const recent = own(history.recentRuns).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return {
    runs, success, noNewData, running,
    partial: total(row => row.partial),
    failed: total(row => row.failed),
    cleanRate: finished > 0 ? (success + noNewData) / finished : null,
    meanRunSeconds: weightedMean(connectors.map(row => ({ mean: row.meanDurationSeconds, weight: row.total - row.running }))),
    meanFailureSeconds: weightedMean(connectors.map(row => ({ mean: row.meanFailureDurationSeconds, weight: row.partial + row.failed }))),
    datasets: [...byDataset.values()].sort((a, b) => b.records - a.records || a.label.localeCompare(b.label)),
    recent: recent.slice(0, RECENT_RUNS_SHOWN),
    moreNotShown: recent.length > RECENT_RUNS_SHOWN || history.recentRunsTruncated,
  };
}

export function durationWords(seconds: number | null): string | null {
  if (seconds === null || !Number.isFinite(seconds)) return null;
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))} sec`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  return `${(seconds / 3600).toFixed(1)} hr`;
}

const DATASETS: Record<string, string> = {
  "daily-sales": "Daily sales",
  "sale-items": "Sale items",
  "ctb-stocktakes": "Stocktakes",
  "stocktake-headers": "Stocktakes",
  "ctb-stocktake-detail": "Stocktake detail",
  "ctb-wastage": "Wastage",
  "wastage-headers": "Wastage",
  "ctb-wastage-detail": "Wastage detail",
  "ctb-stocks": "Stock on hand",
  "ctb-invoices": "Invoices",
  "ctb-invoices-ajax": "Invoices",
  "ctb-sftp": "Invoice files",
  "sftp": "Invoice files",
  "ctb-suppliers": "Suppliers",
  "ctb-stock-orders": "Stock orders",
  "ctb-stock-variance": "Stock variance",
  "ctb-statements": "Statements",
  "ctb-reference-data": "Reference data",
  "ctb-recipes": "Recipes",
  "recipe-headers": "Recipes",
  "ctb-recipe-ingredients": "Recipe ingredients",
  "ctb-recipe-cost": "Recipe costs",
  "ctb-sale-recipe-links": "Recipe links",
  "lightspeed-sale-items": "Sale items",
  "lightspeed-payments": "Payments",
  "lightspeed-insights": "Lightspeed insights",
  "lightspeed-product-catalog": "Product catalogue",
  "opentable-reservations": "Bookings",
  "opentable-reviews": "Reviews",
  "opentable-menu-items": "Menu",
  "tanda-api": "Shifts",
};

export function datasetLabel(dataset: string): string {
  if (dataset === "UNSCOPED") return "Not attributed";
  const base = dataset.split("#")[0];
  const key = base.includes(":") ? base.slice(0, base.indexOf(":")) : base;
  return DATASETS[key] ?? key.replace(/[-_]+/g, " ").replace(/^./, letter => letter.toUpperCase());
}

export type RunTone = "good" | "caution" | "bad" | "info";

export const RUN_STATUS: Record<RunHistoryStatus, { label: string; tone: RunTone }> = {
  SUCCESS: { label: "Worked", tone: "good" },
  NO_NEW_DATA: { label: "Nothing new", tone: "info" },
  PARTIAL: { label: "Partly imported", tone: "caution" },
  FAILED: { label: "Failed", tone: "bad" },
  RUNNING: { label: "Running", tone: "info" },
};

export function runStatus(status: string): { label: string; tone: RunTone } {
  return RUN_STATUS[status.toUpperCase() as RunHistoryStatus] ?? { label: failureWords(status), tone: "info" };
}

export interface WaitingRun { runId: string; text: string }

export function waitingRuns(connectors: readonly ConnectorStatus[], when: (iso: string) => string): WaitingRun[] {
  const found = new Map<string, WaitingRun>();
  for (const connector of connectors) {
    for (const held of connector.evidence?.heldDeliveries ?? []) {
      if (found.has(held.runId)) continue;
      const reason = held.reason ? held.reason.message ?? failureWords(held.reason.type) : null;
      found.set(held.runId, { runId: held.runId, text: `Delivery held${held.reason ? ` ${when(held.reason.at)}` : ""}${reason ? `: ${reason}` : ""}` });
    }
    const evidence = connector.evidence;
    if (evidence?.oldestUnresolvedRunId && evidence.unresolvedRuns > 0 && !found.has(evidence.oldestUnresolvedRunId)) {
      found.set(evidence.oldestUnresolvedRunId, {
        runId: evidence.oldestUnresolvedRunId,
        text: evidence.unresolvedRuns === 1 ? `1 run of ${connector.connectorName} not yet resolved` : `${evidence.unresolvedRuns} runs of ${connector.connectorName} not yet resolved; this is the oldest`,
      });
    }
  }
  return [...found.values()];
}

export interface RunDetail {
  title: string;
  fields: { label: string; value: string }[];
  tone: RunTone;
  status: string;
  problems: { id: string; what: string; message: string | null; held: boolean; items: string[] }[];
  steps: { id: string; text: string; failed: boolean }[];
  related: { label: string; href: string }[];
  technical: string[];
}

const STAGES: Record<string, string> = { FETCHED: "Fetch", PARSED: "Read", CANONICALIZED: "Recorded", PROJECTED: "Used in figures" };

export function runDetail(run: IngestionRunEvidence, when: (iso: string) => string, hrefForRun: (runId: string) => string): RunDetail {
  const status = runStatus(run.recordedStatus);
  const count = (value: number | null) => value === null ? "Not recorded" : formatValue(value, "count");
  const fields = [
    { label: "Started", value: when(run.startedAt) },
    { label: "Feed", value: run.connectorName },
    { label: "Files or pages received", value: count(run.acquired) },
  ];
  if (run.processed !== null || run.deferred !== null) {
    fields.push({ label: "Processed", value: count(run.processed) }, { label: "Put off for later", value: count(run.deferred) });
  }
  return {
    title: `Run, ${when(run.startedAt)}`,
    fields,
    tone: status.tone,
    status: status.label,
    problems: run.failures.map((failure, index) => ({
      id: `${failure.type}:${index}`,
      what: failure.note ? `Held: ${failureWords(failure.type)}` : failureWords(failure.type),
      message: failure.message,
      held: failure.note,
      items: failure.scopes.map(scope => scope.scope),
    })),
    steps: run.stages.map((stage, index) => ({
      id: `${stage.stage}:${index}`,
      text: `${STAGES[stage.stage] ?? failureWords(stage.stage)} · ${datasetLabel(stage.dataset)} · ${runStatus(stage.outcome).label.toLowerCase()}`,
      failed: stage.outcome.toUpperCase() === "FAILED",
    })),
    related: [
      ...(run.recoveryRunId ? [{ label: "Run that recovered this", href: hrefForRun(run.recoveryRunId) }] : []),
      ...run.companionRunIds.map(runId => ({ label: "Companion run", href: hrefForRun(runId) })),
    ],
    technical: [
      `run ${run.runId} · ${run.recordedStatus}`,
      ...run.reasons.map(reason => [reason.type, reason.message, reason.stackTrace].filter(Boolean).join("\n")),
      ...run.rawRecords.map(raw => `raw ${raw.rawId}${raw.deliveryRef ? ` · ${raw.deliveryRef}` : ""}`),
      ...(run.moreRawRecords ? ["more raw records not listed"] : []),
    ],
  };
}

export function errorsText(connectors: readonly ConnectorStatus[]): string {
  return connectors.map(connector => {
    const error = connector.failure?.stackTrace ?? connector.failure?.message;
    return error ? `${connector.source} ${connector.connectorName} (${connector.status})${connector.evidence?.runId ? ` run ${connector.evidence.runId}` : ""}\n${error}` : null;
  }).filter(Boolean).join("\n\n");
}

export interface SourceHistoryView {
  stats: { label: string; value: string | null; missing: string }[];
  datasets: { id: string; label: string; records: string; delivered: string | null }[];
  runs: { id: string; href: string; when: string; status: string; tone: RunTone; detail: string | null }[];
  more: string | null;
}

export function sourceHistoryView(summary: SourceRunSummary, when: (iso: string) => string, hrefForRun: (runId: string) => string): SourceHistoryView {
  const count = (value: number) => formatValue(value, "count");
  return {
    stats: [
      { label: "Runs", value: count(summary.runs), missing: "" },
      { label: "Worked cleanly", value: summary.cleanRate === null ? null : formatValue(summary.cleanRate * 100, "percent"), missing: "No finished runs" },
      { label: "Worked", value: count(summary.success), missing: "" },
      { label: "Nothing new", value: count(summary.noNewData), missing: "" },
      { label: "Partly imported", value: count(summary.partial), missing: "" },
      { label: "Failed", value: count(summary.failed), missing: "" },
      ...(summary.running ? [{ label: "Running now", value: count(summary.running), missing: "" }] : []),
      { label: "Typical run", value: durationWords(summary.meanRunSeconds), missing: "Not recorded" },
      { label: "Typical failed run", value: durationWords(summary.meanFailureSeconds), missing: summary.partial + summary.failed ? "Not recorded" : "No failed runs" },
    ],
    datasets: summary.datasets.map(dataset => ({
      id: dataset.dataset, label: dataset.label, records: count(dataset.records),
      delivered: dataset.lastDeliveredAt ? when(dataset.lastDeliveredAt) : null,
    })),
    runs: summary.recent.map(run => {
      const status = runStatus(run.status);
      const records = run.datasets.reduce((sum, dataset) => sum + dataset.records, 0);
      const problem = run.failures[0] ?? run.notes[0];
      return {
        id: run.runId, href: hrefForRun(run.runId), when: when(run.startedAt), status: status.label, tone: status.tone,
        detail: [run.connectorName, problem ? failureWords(problem.type) : records ? `${count(records)} raw records` : null, durationWords(run.durationSeconds)].filter(Boolean).join(" · ") || null,
      };
    }),
    more: summary.moreNotShown ? `Showing the latest ${summary.recent.length} runs.` : null,
  };
}

export const RUN_HISTORY_DAYS = 28;

export const INVOICE_FILE_SOURCE = "CTB";

export interface SourceRunsModel {
  history: Loaded<SourceRunSummary>;
  run: Loaded<IngestionRunEvidence> | null;
}

export async function loadSourceRuns(api: Pick<DataApi, "getConnectorRunHistory" | "getIngestionRun">, code: string, runId: string | null): Promise<SourceRunsModel> {
  const [history, run] = await Promise.all([
    load(api.getConnectorRunHistory(RUN_HISTORY_DAYS)),
    runId ? load(api.getIngestionRun(runId)) : null,
  ]);
  return {
    history: history.kind === "ok" ? { kind: "ok", value: summariseSourceRuns(history.value, code) } : history,
    run: run && !(run.kind === "ok" && run.value.source.toUpperCase() !== code) ? run : null,
  };
}
