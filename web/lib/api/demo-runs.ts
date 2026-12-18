import "server-only";
import { addDays, venueToday } from "@/lib/url-state/period";
import { demoGaps } from "./demo-reporting";
import type {
  ClassifiedFailure,
  ConnectorRunHistory,
  IngestionRunEvidence,
  RunHistoryConnectorSummary,
  RunHistoryDatasetSummary,
  RunHistoryRun,
  RunHistoryStatus,
} from "./types";

interface Channel { source: string; connectorName: string; time: string; seconds: number; datasets: Record<string, number> }

const CHANNELS: Channel[] = [
  { source: "LIGHTSPEED", connectorName: "lightspeed-sale-items", time: "19:00:00", seconds: 182, datasets: { "lightspeed-sale-items": 12 } },
  { source: "LIGHTSPEED", connectorName: "lightspeed-payments", time: "19:02:00", seconds: 41, datasets: { "lightspeed-payments": 6 } },
  { source: "TANDA", connectorName: "tanda-api", time: "19:30:00", seconds: 64, datasets: { "tanda-api": 3 } },
  { source: "CTB", connectorName: "ctb-revenue", time: "20:00:00", seconds: 305, datasets: { "daily-sales": 1, "sale-items": 18, "ctb-stocktakes": 3, "ctb-wastage": 4 } },
  { source: "CTB", connectorName: "ctb-invoices", time: "20:05:00", seconds: 9, datasets: { "ctb-invoices": 2 } },
  { source: "CTB", connectorName: "ctb-sftp", time: "20:30:00", seconds: 22, datasets: { "ctb-sftp": 1 } },
  { source: "OPENTABLE", connectorName: "opentable-reservations", time: "18:45:00", seconds: 27, datasets: { "opentable-reservations": 5 } },
  { source: "OPENTABLE", connectorName: "opentable-reviews", time: "18:46:00", seconds: 12, datasets: { "opentable-reviews": 2 } },
];

const RECENT_RUNS_KEPT = 200;

const at = (date: string, time: string) => `${date}T${time}Z`;

function later(iso: string, seconds: number): string {
  return new Date(Date.parse(iso) + seconds * 1000).toISOString().replace(".000Z", "Z");
}

function failure(type: string, message: string, when: string, failureClass: ClassifiedFailure["failureClass"]): ClassifiedFailure {
  return { type, message, at: when, failureClass };
}

function runFor(channel: Channel, date: string, today: string): RunHistoryRun {
  const lastNight = addDays(today, -1);
  const startedAt = at(date, channel.time);
  const gap = demoGaps(today).salesMissing[0];
  let status: RunHistoryStatus = "SUCCESS";
  let runId = `demo-${channel.connectorName}-${date}`;
  let failures: ClassifiedFailure[] = [];
  let notes: ClassifiedFailure[] = [];
  let seconds: number | null = channel.seconds + (Number(date.slice(-2)) % 5) * 3;
  if (channel.connectorName === "tanda-api" && date >= addDays(today, -2)) {
    status = "FAILED";
    runId = date === lastNight ? "demo-tanda-latest" : "demo-tanda-earlier";
    seconds = 4;
    failures = [failure("CONNECTOR_FETCH_FAILED", "Tanda refused the API token (401 Unauthorized).", later(startedAt, 4), "RECOVERABLE")];
  } else if (channel.connectorName === "lightspeed-sale-items" && date === gap) {
    status = "FAILED";
    runId = "demo-lightspeed-gap";
    seconds = 180;
    failures = [failure("CONNECTOR_SCHEMA_MISMATCH", "Lightspeed sent sale items in a shape Goldy's doesn't read.", later(startedAt, 180), "RECOVERABLE")];
  } else if (channel.connectorName === "ctb-invoices" && (date === lastNight || date === addDays(today, -9))) {
    status = "PARTIAL";
    if (date === lastNight) runId = "demo-ctb-invoices";
    notes = [failure("INVOICE_IDENTITY_WITHHELD", "1 invoice held until its supplier is confirmed. Other invoices processed.", later(startedAt, 9), "NEEDS_REVIEW")];
  } else if (channel.connectorName === "opentable-reviews" && Number(date.slice(-2)) % 3 !== 0) {
    status = "NO_NEW_DATA";
  } else if (channel.connectorName === "ctb-sftp" && date === addDays(today, -5)) {
    seconds = null;
  }
  const delivered = status === "SUCCESS" || status === "PARTIAL";
  const datasets = delivered ? Object.entries(channel.datasets).map(([dataset, records]) => ({ dataset, records, firstFetchedAt: later(startedAt, 1), lastFetchedAt: later(startedAt, 2) })) : [];
  const fetched = datasets.reduce((sum, dataset) => sum + dataset.records, 0);
  return {
    runId, source: channel.source, connectorName: channel.connectorName, status, startedAt,
    completedAt: seconds === null ? null : later(startedAt, seconds), durationSeconds: seconds,
    fetchedCount: fetched, persistedCount: fetched, failureSummary: failures[0]?.message ?? null,
    datasets, failures, notes,
    closedByRunId: runId === "demo-lightspeed-gap" ? `demo-lightspeed-sale-items-${addDays(gap, 1)}` : null,
    closureBasis: runId === "demo-lightspeed-gap" ? "COVERAGE" : null,
  };
}

function demoRuns(days: number, today: string): RunHistoryRun[] {
  const runs: RunHistoryRun[] = [];
  for (let back = days; back >= 1; back -= 1) {
    for (const channel of CHANNELS) runs.push(runFor(channel, addDays(today, -back), today));
  }
  return runs.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

function mean(values: (number | null)[]): number | null {
  const known = values.filter((value): value is number => value !== null);
  return known.length ? known.reduce((sum, value) => sum + value, 0) / known.length : null;
}

function count(runs: RunHistoryRun[], status: RunHistoryStatus): number {
  return runs.filter(run => run.status === status).length;
}

export function demoRunHistory(days: number, today = venueToday()): ConnectorRunHistory {
  const runs = demoRuns(days, today);
  const connectors: RunHistoryConnectorSummary[] = CHANNELS.map(channel => {
    const own = runs.filter(run => run.connectorName === channel.connectorName);
    const failed = own.filter(run => run.status === "FAILED" || run.status === "PARTIAL");
    return {
      source: channel.source, connectorName: channel.connectorName, total: own.length,
      success: count(own, "SUCCESS"), partial: count(own, "PARTIAL"), failed: count(own, "FAILED"),
      noNewData: count(own, "NO_NEW_DATA"), running: count(own, "RUNNING"), withNotes: own.filter(run => run.notes.length).length,
      lastRunAt: own[0]?.startedAt ?? null, lastFailureAt: failed[0]?.startedAt ?? null,
      meanDurationSeconds: mean(own.map(run => run.durationSeconds)),
      meanFailureDurationSeconds: mean(failed.map(run => run.durationSeconds)),
    };
  });
  const datasets: RunHistoryDatasetSummary[] = CHANNELS.flatMap(channel => Object.keys(channel.datasets).map(dataset => {
    const delivered = runs.filter(run => run.connectorName === channel.connectorName).flatMap(run => run.datasets.filter(entry => entry.dataset === dataset));
    return {
      source: channel.source, connectorName: channel.connectorName, dataset, observedRuns: delivered.length,
      records: delivered.reduce((sum, entry) => sum + entry.records, 0), lastDeliveredAt: delivered[0]?.lastFetchedAt ?? null,
      failedRuns: 0, failureCount: 0, lastFailureAt: null, failureTypes: [],
    };
  }));
  const recentFailures = runs.filter(run => run.failures.length).map(run => ({
    runId: run.runId, source: run.source, connectorName: run.connectorName, runStatus: run.status, failureType: run.failures[0].type,
    message: run.failures[0].message, at: run.failures[0].at, datasets: [], failureClass: run.failures[0].failureClass ?? null, closedByRunId: run.closedByRunId,
  }));
  const dates = [...new Set(runs.map(run => run.startedAt.slice(0, 10)))].sort();
  const day = (date: string, own: RunHistoryRun[]) => ({ date, success: count(own, "SUCCESS"), partial: count(own, "PARTIAL"), failed: count(own, "FAILED"), noNewData: count(own, "NO_NEW_DATA"), running: count(own, "RUNNING") });
  return {
    from: at(addDays(today, -days), "13:00:00"), to: at(today, "13:00:00"), days, totalRuns: runs.length,
    connectors, datasets, failureCauses: [], noteCauses: [],
    daily: dates.map(date => day(date, runs.filter(run => run.startedAt.startsWith(date)))),
    recentRuns: runs.slice(0, RECENT_RUNS_KEPT), recentFailures,
    recentRunsTruncated: runs.length > RECENT_RUNS_KEPT, recentFailuresTruncated: false,
    sourceDaily: { zone: "Australia/Melbourne", firstDate: dates[0] ?? today, lastDate: dates.at(-1) ?? today,
      days: [...new Set(CHANNELS.map(channel => channel.source))].flatMap(source => dates.map(date => ({ source, ...day(date, runs.filter(run => run.source === source && run.startedAt.startsWith(date))) }))) },
  };
}

export function demoIngestionRun(runId: string, today = venueToday()): IngestionRunEvidence | null {
  const run = demoRuns(28, today).find(candidate => candidate.runId === runId);
  if (!run) return null;
  const held = run.notes.some(note => note.type === "INVOICE_IDENTITY_WITHHELD");
  const sftp = run.connectorName === "ctb-sftp";
  return {
    runId: run.runId, source: run.source, connectorName: run.connectorName, recordedStatus: run.status, startedAt: run.startedAt,
    reasons: [...run.failures, ...run.notes],
    failures: [
      ...run.failures.map(entry => ({ ...entry, scopes: [], note: false })),
      ...run.notes.map(entry => ({ ...entry, note: true, scopes: held ? [{ scope: "invoice:INV-20418", failureType: entry.type, retainedRawIds: ["00000000-0000-0000-0000-000000000003"] }] : [] })),
    ],
    stages: run.status === "FAILED"
      ? [{ stage: "FETCHED", outcome: "FAILED", dataset: run.connectorName, at: run.failures[0]?.at ?? run.startedAt }]
      : [
          { stage: "PARSED", outcome: "SUCCESS", dataset: run.connectorName, at: later(run.startedAt, 1) },
          { stage: "CANONICALIZED", outcome: held ? "PARTIAL" : "SUCCESS", dataset: run.connectorName, at: later(run.startedAt, 2) },
        ],
    rawRecords: run.datasets.map((dataset, index) => ({ rawId: `00000000-0000-0000-0000-${String(index + 10).padStart(12, "0")}`, sha256: "0".repeat(64), deliveryRef: dataset.dataset, fetcherIdentity: run.connectorName, parentRawId: null })),
    moreRawRecords: false, companionRunIds: [], recoveryRunId: run.closedByRunId,
    acquired: run.fetchedCount, processed: sftp ? (run.durationSeconds === null ? null : run.fetchedCount) : null, deferred: sftp ? 0 : null,
  };
}
