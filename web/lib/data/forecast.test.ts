import { describe, expect, it } from "vitest";
import type { ForecastRun } from "@/lib/api/types";
import {
  accuracyRows,
  comparisonSummary,
  isRunId,
  loadForecastDiagnostics,
  runRows,
} from "./forecast";

function run(id: string, createdAt: string, status: ForecastRun["status"] = "SUCCEEDED"): ForecastRun {
  return {
    id, status, targetMetric: "sales.net", historyFrom: "2025-12-01", historyTo: "2026-12-16", horizonDays: 90, createdAt,
    series: status === "SUCCEEDED" ? [{ date: "2026-12-17", median: 9000, p10: 8000, p90: 10000, food: null, bev: null }] : null,
    errorMessage: null,
  };
}

describe("accuracyRows", () => {
  it("turns counts within $2,000 into a share and leaves out bands with nothing scored", () => {
    const rows = accuracyRows({ from: "2026-12-24", to: "2026-12-27", bands: [
      { fromDay: 1, toDay: 7, days: 8, live: { averageMiss: 2100, within1000: 2, within2000: 4 }, trial: { averageMiss: 1800, within1000: 3, within2000: 6 } },
      { fromDay: 8, toDay: 14, days: 0, live: null, trial: null },
    ] });
    expect(rows).toEqual([{ key: "1", ahead: "1 to 7 days", days: 8, liveMiss: 2100, trialMiss: 1800, liveWithin2000: 50, trialWithin2000: 75 }]);
  });
});

describe("comparisonSummary", () => {
  it("turns the fraction MAPE into a percent and counts days still to come", () => {
    expect(comparisonSummary({ runId: "a", mape: 0.0412, mae: 512, points: [
      { date: "2026-12-01", predictedMedian: 1, actual: 2, trialMedian: 1 }, { date: "2026-12-02", predictedMedian: 1, actual: null, trialMedian: null },
    ] })).toEqual({ mapePercent: 4.12, mae: 512, compared: 1, awaiting: 1 });
  });
  it("leaves accuracy missing before any actual arrives", () => {
    expect(comparisonSummary({ runId: "a", mape: null, mae: null, points: [] })).toEqual({ mapePercent: null, mae: null, compared: 0, awaiting: 0 });
  });
});

describe("runRows", () => {
  it("lists newest first, and marks the open run", () => {
    const rows = runRows([run("old", "2026-11-01T00:00:00Z"), run("new", "2026-12-01T00:00:00Z", "FAILED")], { kind: "error" }, "old", id => `/x?forecast=${id}`);
    expect(rows.map(r => [r.id, r.selected, r.metric])).toEqual([["new", false, "sales.net"], ["old", true, "sales.net"]]);
  });
});

describe("loadForecastDiagnostics", () => {
  const runs = [run("latest", "2026-12-16T19:00:00Z"), run("older", "2026-11-20T19:00:00Z")];
  const api = {
    listForecastRuns: async () => runs,
    listForecastMetrics: async () => [],
    getForecastRun: async (id: string) => runs.find(r => r.id === id)!,
    getForecastComparison: async (id: string) => ({ runId: id, mape: null, mae: null, points: [] }),
    getForecastAccuracy: async () => ({ from: null, to: null, bands: [] }),
  };
  it("opens the latest finished run by default and a past run by id", async () => {
    expect((await loadForecastDiagnostics(api, "runs", null)).selected).toEqual({ kind: "ok", value: runs[0] });
    const past = await loadForecastDiagnostics(api, "accuracy", "older");
    expect(past.selected).toEqual({ kind: "ok", value: runs[1] });
    expect(past.latestId).toBe("latest");
    expect(past.comparison).toEqual({ kind: "ok", value: { runId: "older", mape: null, mae: null, points: [] } });
  });
  it("ignores a malformed id and only compares on the accuracy tab", async () => {
    expect(isRunId("../etc")).toBe(false);
    const loaded = await loadForecastDiagnostics(api, "runs", "../etc");
    expect(loaded.selected).toEqual({ kind: "ok", value: runs[0] });
    expect(loaded.comparison).toBeNull();
  });
});
