import { describe, expect, it } from "vitest";
import type { ConnectorRunHistory, ConnectorStatus, IngestionRunEvidence, RunHistoryConnectorSummary, RunHistoryRun } from "@/lib/api/types";
import { datasetLabel, durationWords, RECENT_RUNS_SHOWN, runDetail, sourceHistoryView, summariseSourceRuns, waitingRuns } from "./source-runs";

const summary = (connectorName: string, source: string, extra: Partial<RunHistoryConnectorSummary> = {}): RunHistoryConnectorSummary => ({
  source, connectorName, total: 0, success: 0, partial: 0, failed: 0, noNewData: 0, running: 0, withNotes: 0,
  lastRunAt: null, lastFailureAt: null, meanDurationSeconds: null, meanFailureDurationSeconds: null, ...extra,
});

const run = (runId: string, source: string, startedAt: string, status: RunHistoryRun["status"] = "SUCCESS"): RunHistoryRun => ({
  runId, source, connectorName: `${source.toLowerCase()}-api`, status, startedAt, completedAt: null, durationSeconds: null,
  fetchedCount: 0, persistedCount: 0, failureSummary: null, datasets: [], failures: [], notes: [], closedByRunId: null, closureBasis: null,
});

function history(extra: Partial<ConnectorRunHistory>): ConnectorRunHistory {
  return {
    from: "2026-11-20T13:00:00Z", to: "2026-12-18T13:00:00Z", days: 28, totalRuns: 0, connectors: [], datasets: [], failureCauses: [], noteCauses: [],
    daily: [], recentRuns: [], recentFailures: [], recentRunsTruncated: false, recentFailuresTruncated: false,
    sourceDaily: { zone: "Australia/Melbourne", firstDate: "2026-11-21", lastDate: "2026-12-18", days: [] }, ...extra,
  };
}

describe("summariseSourceRuns", () => {
  it("adds up one source's feeds, leaving running runs out of the clean rate and weighting the means", () => {
    const result = summariseSourceRuns(history({
      connectors: [
        summary("ctb-revenue", "CTB", { total: 10, success: 8, noNewData: 1, failed: 1, meanDurationSeconds: 300, meanFailureDurationSeconds: 60 }),
        summary("ctb-invoices", "CTB", { total: 10, success: 6, partial: 2, running: 2, meanDurationSeconds: 10, meanFailureDurationSeconds: 30 }),
        summary("tanda-api", "TANDA", { total: 5, failed: 5 }),
      ],
      datasets: [
        { source: "CTB", connectorName: "ctb-invoices", dataset: "ctb-invoices", observedRuns: 3, records: 4, lastDeliveredAt: "2026-12-16T09:00:00Z", failedRuns: 0, failureCount: 0, lastFailureAt: null, failureTypes: [] },
        { source: "CTB", connectorName: "ctb-revenue", dataset: "ctb-invoices-ajax", observedRuns: 2, records: 5, lastDeliveredAt: "2026-12-17T09:00:00Z", failedRuns: 0, failureCount: 0, lastFailureAt: null, failureTypes: [] },
        { source: "TANDA", connectorName: "tanda-api", dataset: "tanda-api", observedRuns: 1, records: 9, lastDeliveredAt: null, failedRuns: 0, failureCount: 0, lastFailureAt: null, failureTypes: [] },
      ],
    }), "CTB");
    expect(result).toMatchObject({ runs: 20, success: 14, noNewData: 1, partial: 2, failed: 1, running: 2 });
    expect(result.cleanRate).toBeCloseTo(15 / 18);
    expect(result.meanRunSeconds).toBeCloseTo((300 * 10 + 10 * 8) / 18);
    expect(result.meanFailureSeconds).toBeCloseTo((60 + 30 * 2) / 3);
    expect(result.datasets).toEqual([{ dataset: "ctb-invoices", label: "Invoices", records: 9, observedRuns: 5, lastDeliveredAt: "2026-12-17T09:00:00Z" }]);
  });

  it("keeps unknowns missing when a source has no finished runs or no durations", () => {
    const result = summariseSourceRuns(history({ connectors: [summary("tanda-api", "TANDA", { total: 1, running: 1 })] }), "TANDA");
    expect(result).toMatchObject({ runs: 1, cleanRate: null, meanRunSeconds: null, meanFailureSeconds: null });
    const view = sourceHistoryView(result, iso => iso, id => `?runid=${id}`);
    expect(view.stats.find(stat => stat.label === "Worked cleanly")).toEqual({ label: "Worked cleanly", value: null, missing: "No finished runs" });
    expect(view.stats.find(stat => stat.label === "Typical run")?.value).toBeNull();
    expect(view.stats.find(stat => stat.label === "Typical failed run")).toMatchObject({ value: null, missing: "No failed runs" });
  });

  it("lists the source's latest runs first and says when more exist", () => {
    const runs = Array.from({ length: RECENT_RUNS_SHOWN + 1 }, (_, day) => run(`r${day}`, "CTB", `2026-12-${String(day + 1).padStart(2, "0")}T09:00:00Z`));
    const result = summariseSourceRuns(history({ recentRuns: [...runs, run("other", "TANDA", "2026-12-30T09:00:00Z")] }), "CTB");
    expect(result.recent[0].runId).toBe(`r${RECENT_RUNS_SHOWN}`);
    expect(result.recent).toHaveLength(RECENT_RUNS_SHOWN);
    expect(result.moreNotShown).toBe(true);
    expect(summariseSourceRuns(history({ recentRuns: runs.slice(0, 2), recentRunsTruncated: true }), "CTB").moreNotShown).toBe(true);
  });
});

describe("waitingRuns", () => {
  it("lists held deliveries and the oldest unresolved run once each", () => {
    const connector: ConnectorStatus = {
      source: "CTB", connectorName: "ctb-invoices", lastRunAt: null, status: "partial", failureCount: 1, runnable: true,
      evidence: { runId: "r2", recordedStatus: "PARTIAL", qualifications: [], unresolvedRuns: 3, oldestUnresolvedRunId: "r1", oldestFailureAt: null,
        heldDeliveries: [{ runId: "r2", reason: { type: "INVOICE_IDENTITY_WITHHELD", message: null, at: "2026-12-17T09:00:00Z" } }, { runId: "r2", reason: null }] },
    };
    expect(waitingRuns([connector], () => "yesterday")).toEqual([
      { runId: "r2", text: "Delivery held yesterday: Held an invoice until its supplier is confirmed" },
      { runId: "r1", text: "3 runs of ctb-invoices not yet resolved; this is the oldest" },
    ]);
  });
});

describe("runDetail", () => {
  it("shows held items, keeps unrecorded counts missing and links the recovery run", () => {
    const evidence: IngestionRunEvidence = {
      runId: "r1", source: "CTB", connectorName: "ctb-sftp", recordedStatus: "PARTIAL", startedAt: "2026-12-17T09:00:00Z",
      reasons: [], failures: [{ type: "INVOICE_IDENTITY_WITHHELD", message: "Supplier unclear", at: "2026-12-17T09:00:05Z", note: true, scopes: [{ scope: "invoice:INV-1", failureType: "INVOICE_IDENTITY_WITHHELD", retainedRawIds: [] }] }],
      stages: [{ stage: "PARSED", outcome: "FAILED", dataset: "ctb-sftp", at: "2026-12-17T09:00:04Z" }],
      rawRecords: [], moreRawRecords: false, companionRunIds: [], recoveryRunId: "r9", acquired: 2, processed: null, deferred: 1,
    };
    const detail = runDetail(evidence, () => "yesterday", id => `?runid=${id}`);
    expect(detail).toMatchObject({ status: "Partly imported", tone: "caution", related: [{ label: "Run that recovered this", href: "?runid=r9" }] });
    expect(detail.fields).toContainEqual({ label: "Processed", value: "Not recorded" });
    expect(detail.problems[0]).toMatchObject({ held: true, items: ["invoice:INV-1"] });
    expect(detail.steps[0]).toEqual({ id: "PARSED:0", text: "Read · Invoice files · failed", failed: true });
  });
});

describe("labels", () => {
  it("names datasets and durations in words", () => {
    expect(datasetLabel("sale-items:2026-12-01")).toBe("Sale items");
    expect(datasetLabel("odd_feed")).toBe("Odd feed");
    expect(durationWords(null)).toBeNull();
    expect(durationWords(42)).toBe("42 sec");
    expect(durationWords(305)).toBe("5 min");
  });
});
