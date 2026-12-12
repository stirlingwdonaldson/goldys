import { datasetKey } from "@/lib/run-history";
import type {
  ConnectorRunHistory,
  FailureClass,
  RunHistoryConnectorSummary,
  RunHistoryDatasetSummary,
  RunHistoryDay,
  RunHistoryFailureCause,
  RunHistoryFailureEvent,
  RunHistoryRun,
  RunHistorySourceDaily,
  RunHistorySourceDay,
  RunHistoryStatus,
} from "./types";

interface DemoFailure {
  type: string;
  message: string | null;
  at: string;
  datasets: string[];
}

interface DemoRun extends RunHistoryRun {
  scopes: { dataset: string; type: string }[];
}

const DATASET_RECORDS: Record<string, number> = {
  "daily-sales": 1,
  "sale-items": 18,
  "ctb-stocktakes": 3,
  "ctb-wastage": 4,
  "ctb-stocks": 6,
  "ctb-invoices-ajax": 2,
  "ctb-invoices": 1,
  "lightspeed-sale-items": 12,
  "lightspeed-insights": 1,
  "opentable-reservations": 5,
  "opentable-reviews": 2,
  "opentable-menu-items": 1,
  "tanda-api": 3,
};

const CHANNELS: {
  source: string;
  connectorName: string;
  offsetMinutes: number;
  datasets: string[];
}[] = [
  { source: "CTB", connectorName: "ctb-revenue", offsetMinutes: 120, datasets: ["daily-sales", "sale-items", "ctb-stocktakes", "ctb-wastage", "ctb-stocks", "ctb-invoices-ajax"] },
  { source: "CTB", connectorName: "ctb-sftp", offsetMinutes: 30, datasets: ["ctb-invoices"] },
  { source: "LIGHTSPEED", connectorName: "lightspeed-sale-items", offsetMinutes: 210, datasets: ["lightspeed-sale-items"] },
  { source: "LIGHTSPEED", connectorName: "lightspeed-insights", offsetMinutes: 240, datasets: ["lightspeed-insights"] },
  { source: "OPENTABLE", connectorName: "opentable-reservations", offsetMinutes: 300, datasets: ["opentable-reservations"] },
  { source: "OPENTABLE", connectorName: "opentable-reviews", offsetMinutes: 330, datasets: ["opentable-reviews"] },
  { source: "TANDA", connectorName: "tanda-api", offsetMinutes: 360, datasets: ["tanda-api"] },
];

function demoFailureClass(type: string, note: boolean): FailureClass {
  if (note) return type === "SALE_ITEM_METADATA_UNOBSERVED" ? "FALSE_FLAG" : "NEEDS_REVIEW";
  return "RECOVERABLE";
}

function closeByLaterSuccess(runs: DemoRun[]) {
  for (const failed of runs) {
    if (failed.status !== "FAILED" || failed.failures[0]?.type !== "CONNECTOR_AUTH_FAILED") continue;
    const recovery = runs.find((run) => run.connectorName === failed.connectorName && run.status === "SUCCESS" && run.startedAt > failed.startedAt);
    if (!recovery) continue;
    failed.closedByRunId = recovery.runId;
    failed.closureBasis = "COVERAGE";
  }
}

export function demoRunHistory(days: number): ConnectorRunHistory {
  const to = new Date();
  const from = new Date(to.getTime() - days * 86_400_000);
  const runs: DemoRun[] = [];

  for (let back = days - 1; back >= 0; back -= 1) {
    const date = new Date(to.getTime() - back * 86_400_000);
    for (const channel of CHANNELS) {
      const started = new Date(date.getTime() - channel.offsetMinutes * 60_000);
      const day = Math.floor(started.getTime() / 86_400_000);
      const outcome = outcomeFor(channel.connectorName, day);
      if (!outcome) continue;
      const durationSeconds = outcome.status === "SUCCESS" ? 22 + (day % 9) * 11 : 64 + (day % 7) * 19;
      const completed = new Date(started.getTime() + durationSeconds * 1000);
      const failureAt = new Date(completed.getTime() - 4_000).toISOString();
      const datasetNames = outcome.failedDatasets.length > 0
        ? channel.datasets.filter((d) => !outcome.failedDatasets.includes(d))
        : channel.datasets;
      const datasets = outcome.status === "FAILED" || outcome.status === "NO_NEW_DATA"
        ? []
        : datasetNames.map((dataset) => ({
            dataset,
            records: DATASET_RECORDS[dataset] ?? 1,
            firstFetchedAt: started.toISOString(),
            lastFetchedAt: completed.toISOString(),
          }));
      const records = datasets.reduce((sum, d) => sum + d.records, 0);
      const failure: DemoFailure | null = outcome.failureType
        ? {
            type: outcome.failureType,
            message: failureMessage(outcome.failureType, outcome.failedDatasets),
            at: failureAt,
            datasets: outcome.failedDatasets,
          }
        : null;
      runs.push({
        runId: `demo-${channel.connectorName}-${started.toISOString().slice(0, 10)}`,
        source: channel.source,
        connectorName: channel.connectorName,
        status: outcome.status,
        startedAt: started.toISOString(),
        completedAt: completed.toISOString(),
        durationSeconds,
        fetchedCount: records,
        persistedCount: outcome.status === "FAILED" ? 0 : records,
        failureSummary: failure ? "1 failure(s) recorded" : null,
        datasets,
        failures: failure && !outcome.note ? [{ type: failure.type, message: failure.message, at: failure.at, failureClass: demoFailureClass(failure.type, false) }] : [],
        notes: failure && outcome.note ? [{ type: failure.type, message: failure.message, at: failure.at, failureClass: demoFailureClass(failure.type, true) }] : [],
        closedByRunId: null,
        closureBasis: null,
        scopes: failure && !outcome.note ? failure.datasets.map((dataset) => ({ dataset, type: failure.type })) : [],
      });
    }
  }

  closeByLaterSuccess(runs);
  const sorted = [...runs].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const publicRuns: RunHistoryRun[] = sorted.slice(0, 100).map((run) => {
    const { scopes, ...publicRun } = run;
    void scopes;
    return publicRun;
  });
  const recentFailures = sorted
    .flatMap((run): RunHistoryFailureEvent[] =>
      run.status === "FAILED" || run.status === "PARTIAL"
        ? run.failures.map((f) => ({
            runId: run.runId,
            source: run.source,
            connectorName: run.connectorName,
            runStatus: run.status,
            failureType: f.type,
            message: f.message,
            at: f.at,
            datasets: run.scopes.map((s) => s.dataset),
            failureClass: f.failureClass ?? null,
            closedByRunId: run.closedByRunId,
          }))
        : [],
    )
    .slice(0, 200);

  return {
    from: from.toISOString(),
    to: to.toISOString(),
    days,
    totalRuns: runs.length,
    connectors: connectorSummaries(runs),
    datasets: datasetSummaries(runs),
    failureCauses: failureCauses(runs, (run) => run.failures),
    noteCauses: failureCauses(runs, (run) => run.notes),
    daily: dailyOutcomes(runs, days, to),
    recentRuns: publicRuns,
    recentFailures,
    recentRunsTruncated: sorted.length > 100,
    recentFailuresTruncated: recentFailures.length >= 200,
    sourceDaily: sourceDaily(runs, from, to),
  };
}

function outcomeFor(
  connector: string,
  day: number,
): { status: RunHistoryStatus; failedDatasets: string[]; failureType: string | null; note?: boolean } | null {
  switch (connector) {
    case "ctb-revenue":
      if (day % 17 === 0) return { status: "FAILED", failedDatasets: ["ctb-wastage", "ctb-stocktakes"], failureType: "CONNECTOR_FETCH_FAILED" };
      if (day % 11 === 0) return { status: "PARTIAL", failedDatasets: ["ctb-wastage"], failureType: "CONNECTOR_SCHEMA_MISMATCH" };
      return { status: "SUCCESS", failedDatasets: [], failureType: null };
    case "ctb-sftp":
      if (day % 13 === 0) return { status: "FAILED", failedDatasets: ["ctb-invoices"], failureType: "SFTP_DOWNLOAD_FAILED" };
      if (day % 5 === 0) return { status: "NO_NEW_DATA", failedDatasets: [], failureType: null };
      return { status: "SUCCESS", failedDatasets: [], failureType: null };
    case "lightspeed-sale-items":
      if (day % 9 === 0) return { status: "SUCCESS", failedDatasets: [], failureType: "SALE_ITEM_METADATA_UNOBSERVED", note: true };
      return { status: "SUCCESS", failedDatasets: [], failureType: null };
    case "opentable-reservations":
      if (day % 10 === 0) return { status: "FAILED", failedDatasets: [], failureType: "CONNECTOR_AUTH_FAILED" };
      return { status: "SUCCESS", failedDatasets: [], failureType: null };
    case "opentable-reviews":
      if (day % 4 === 0) return { status: "NO_NEW_DATA", failedDatasets: [], failureType: null };
      return { status: "SUCCESS", failedDatasets: [], failureType: null };
    case "tanda-api":
      if (day % 7 === 0) return { status: "FAILED", failedDatasets: [], failureType: "TANDA_TOKEN_REJECTED" };
      if (day % 12 === 0) return { status: "PARTIAL", failedDatasets: [], failureType: "TANDA_RATE_LIMITED" };
      return { status: "SUCCESS", failedDatasets: [], failureType: null };
    default:
      return { status: "SUCCESS", failedDatasets: [], failureType: null };
  }
}

function failureMessage(type: string, datasets: string[]): string {
  switch (type) {
    case "CONNECTOR_FETCH_FAILED":
      return `CTB datasets failed: ${datasets.map((d) => `${d}: CONNECTOR_SCHEMA_MISMATCH`).join(", ")}`;
    case "CONNECTOR_SCHEMA_MISMATCH":
      return "CTB dataset ctb-wastage: CONNECTOR_SCHEMA_MISMATCH: review retained report headers";
    case "SFTP_DOWNLOAD_FAILED":
      return "Could not download the invoice file from the SFTP drop";
    case "SALE_ITEM_METADATA_UNOBSERVED":
      return "Staff names are absent from some retained sale lines";
    case "CONNECTOR_AUTH_FAILED":
      return "OpenTable sign-in was rejected";
    case "TANDA_TOKEN_REJECTED":
      return "Tanda rejected the configured token";
    case "TANDA_RATE_LIMITED":
      return "Tanda rate limited the request";
    default:
      return type;
  }
}

function connectorSummaries(runs: DemoRun[]): RunHistoryConnectorSummary[] {
  const map = new Map<string, { summary: RunHistoryConnectorSummary; durations: number[]; failureDurations: number[] }>();
  for (const run of runs) {
    const key = `${run.source}|${run.connectorName}`;
    const entry = map.get(key) ?? {
      summary: {
        source: run.source,
        connectorName: run.connectorName,
        total: 0,
        success: 0,
        partial: 0,
        failed: 0,
        noNewData: 0,
        running: 0,
        withNotes: 0,
        lastRunAt: null,
        lastFailureAt: null,
        meanDurationSeconds: null,
        meanFailureDurationSeconds: null,
      },
      durations: [],
      failureDurations: [],
    };
    entry.summary.total += 1;
    if (run.status === "SUCCESS") entry.summary.success += 1;
    else if (run.status === "PARTIAL") entry.summary.partial += 1;
    else if (run.status === "FAILED") entry.summary.failed += 1;
    else if (run.status === "NO_NEW_DATA") entry.summary.noNewData += 1;
    else entry.summary.running += 1;
    if (run.notes.length > 0 && (run.status === "SUCCESS" || run.status === "NO_NEW_DATA")) entry.summary.withNotes += 1;
    if (!entry.summary.lastRunAt || run.startedAt > entry.summary.lastRunAt) entry.summary.lastRunAt = run.startedAt;
    if ((run.status === "FAILED" || run.status === "PARTIAL") && run.failures[0]) {
      if (!entry.summary.lastFailureAt || run.failures[0].at > entry.summary.lastFailureAt) {
        entry.summary.lastFailureAt = run.failures[0].at;
      }
    }
    if (run.durationSeconds != null) entry.durations.push(run.durationSeconds);
    if (run.durationSeconds != null && (run.status === "FAILED" || run.status === "PARTIAL")) {
      entry.failureDurations.push(run.durationSeconds);
    }
    map.set(key, entry);
  }
  return [...map.values()].map(({ summary, durations, failureDurations }) => ({
    ...summary,
    meanDurationSeconds: mean(durations),
    meanFailureDurationSeconds: mean(failureDurations),
  }));
}

interface DatasetBuilder {
  summary: RunHistoryDatasetSummary;
  failureTypes: Set<string>;
}

function datasetSummaries(runs: DemoRun[]): RunHistoryDatasetSummary[] {
  const map = new Map<string, DatasetBuilder>();
  for (const run of runs) {
    for (const d of run.datasets) {
      const key = `${run.source}|${run.connectorName}|${datasetKey(d.dataset)}`;
      const entry = map.get(key) ?? {
        summary: {
          source: run.source,
          connectorName: run.connectorName,
          dataset: datasetKey(d.dataset),
          observedRuns: 0,
          records: 0,
          lastDeliveredAt: null,
          failedRuns: 0,
          failureCount: 0,
          lastFailureAt: null,
          failureTypes: [],
        },
        failureTypes: new Set<string>(),
      };
      entry.summary.observedRuns += 1;
      entry.summary.records += d.records;
      if (!entry.summary.lastDeliveredAt || d.lastFetchedAt > entry.summary.lastDeliveredAt) {
        entry.summary.lastDeliveredAt = d.lastFetchedAt;
      }
      map.set(key, entry);
    }
    for (const scope of run.scopes) {
      const key = `${run.source}|${run.connectorName}|${datasetKey(scope.dataset)}`;
      const entry = map.get(key) ?? {
        summary: {
          source: run.source,
          connectorName: run.connectorName,
          dataset: datasetKey(scope.dataset),
          observedRuns: 0,
          records: 0,
          lastDeliveredAt: null,
          failedRuns: 0,
          failureCount: 0,
          lastFailureAt: null,
          failureTypes: [],
        },
        failureTypes: new Set<string>(),
      };
      entry.summary.failedRuns += 1;
      entry.summary.failureCount += 1;
      const at = run.failures[0]?.at ?? run.startedAt;
      if (!entry.summary.lastFailureAt || at > entry.summary.lastFailureAt) entry.summary.lastFailureAt = at;
      entry.failureTypes.add(scope.type);
      map.set(key, entry);
    }
  }
  return [...map.values()].map(({ summary, failureTypes }) => ({
    ...summary,
    failureTypes: [...failureTypes].sort(),
  }));
}

function failureCauses(runs: DemoRun[], entries: (run: DemoRun) => RunHistoryRun["failures"]): RunHistoryFailureCause[] {
  const map = new Map<string, { cause: RunHistoryFailureCause; datasets: Set<string> }>();
  for (const run of runs) {
    for (const failure of entries(run)) {
      const key = `${run.source}|${run.connectorName}|${failure.type}`;
      const entry = map.get(key) ?? {
        cause: {
          source: run.source,
          connectorName: run.connectorName,
          failureType: failure.type,
          count: 0,
          firstAt: failure.at,
          lastAt: failure.at,
          example: failure.message,
          datasets: [],
          failureClass: failure.failureClass ?? null,
        },
        datasets: new Set<string>(),
      };
      entry.cause.count += 1;
      if (failure.at < entry.cause.firstAt) entry.cause.firstAt = failure.at;
      if (failure.at > entry.cause.lastAt) entry.cause.lastAt = failure.at;
      run.scopes.forEach((s) => entry.datasets.add(s.dataset));
      map.set(key, entry);
    }
  }
  return [...map.values()]
    .map(({ cause, datasets }) => ({ ...cause, datasets: [...datasets].sort() }))
    .sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

const VENUE_ZONE = "Australia/Melbourne";
const venueDate = new Intl.DateTimeFormat("en-CA", { timeZone: VENUE_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

function sourceDaily(runs: DemoRun[], from: Date, to: Date): RunHistorySourceDaily {
  const cells = new Map<string, RunHistorySourceDay>();
  for (const run of runs) {
    const date = venueDate.format(new Date(run.startedAt));
    const key = `${run.source}|${date}`;
    const cell = cells.get(key) ?? { source: run.source, date, success: 0, partial: 0, failed: 0, noNewData: 0, running: 0 };
    if (run.status === "SUCCESS") cell.success += 1;
    else if (run.status === "PARTIAL") cell.partial += 1;
    else if (run.status === "FAILED") cell.failed += 1;
    else if (run.status === "NO_NEW_DATA") cell.noNewData += 1;
    else cell.running += 1;
    cells.set(key, cell);
  }
  return { zone: VENUE_ZONE, firstDate: venueDate.format(from), lastDate: venueDate.format(to), days: [...cells.values()].sort((a, b) => a.source.localeCompare(b.source) || a.date.localeCompare(b.date)) };
}

function dailyOutcomes(runs: DemoRun[], days: number, to: Date): RunHistoryDay[] {
  const map = new Map<string, RunHistoryDay>();
  for (let back = days - 1; back >= 0; back -= 1) {
    const date = new Date(to.getTime() - back * 86_400_000).toISOString().slice(0, 10);
    map.set(date, { date, success: 0, partial: 0, failed: 0, noNewData: 0, running: 0 });
  }
  for (const run of runs) {
    const day = map.get(run.startedAt.slice(0, 10));
    if (!day) continue;
    if (run.status === "SUCCESS") day.success += 1;
    else if (run.status === "PARTIAL") day.partial += 1;
    else if (run.status === "FAILED") day.failed += 1;
    else if (run.status === "NO_NEW_DATA") day.noNewData += 1;
    else day.running += 1;
  }
  return [...map.values()];
}

function mean(values: number[]): number | null {
  return values.length === 0 ? null : values.reduce((sum, v) => sum + v, 0) / values.length;
}
